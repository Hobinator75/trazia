// File/Zip I/O for .pkpass import. Kept separate from the pure pkpass.ts parser
// so the parser stays node-safe and unit-tested. Mirrors the document-picker +
// expo-file-system pattern used by src/lib/backup/index.ts.

import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import JSZip from 'jszip';

import { parsePassJson } from './pkpass';

export type PkpassImport =
  | { ok: true; message: string; anchorYear?: number }
  | { ok: false; reason: 'cancelled' | 'io' | 'invalid'; message?: string };

// Let the user pick a .pkpass from Files/Wallet exports, unzip it, and pull the
// barcode (BCBP) string + year anchor out of pass.json. Never throws.
export async function pickAndParsePkpass(): Promise<PkpassImport> {
  let pick: DocumentPicker.DocumentPickerResult;
  try {
    pick = await DocumentPicker.getDocumentAsync({
      // Some providers report .pkpass as octet-stream/zip — keep it permissive.
      type: ['application/vnd.apple.pkpass', 'application/zip', '*/*'],
      copyToCacheDirectory: true,
    });
  } catch (e) {
    return { ok: false, reason: 'io', message: e instanceof Error ? e.message : String(e) };
  }

  if (pick.canceled || !pick.assets[0]) return { ok: false, reason: 'cancelled' };

  try {
    const base64 = await FileSystem.readAsStringAsync(pick.assets[0].uri, {
      encoding: FileSystem.EncodingType.Base64,
    });
    const zip = await JSZip.loadAsync(base64, { base64: true });
    const entry = zip.file('pass.json');
    if (!entry) return { ok: false, reason: 'invalid' };

    const json: unknown = JSON.parse(await entry.async('string'));
    const parsed = parsePassJson(json);
    if (!parsed.ok || !parsed.message) return { ok: false, reason: 'invalid' };

    return {
      ok: true,
      message: parsed.message,
      ...(parsed.anchorYear !== undefined ? { anchorYear: parsed.anchorYear } : {}),
    };
  } catch (e) {
    return { ok: false, reason: 'io', message: e instanceof Error ? e.message : String(e) };
  }
}
