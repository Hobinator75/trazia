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

// Resource caps for untrusted .pkpass input. A real boarding-pass bundle is a
// few KB (plus optional logos); these limits exist purely to keep a malicious
// or corrupt file (zip bomb / oversized blob) from OOM-crashing the app. The
// user picks the file themselves, so the only risk is a self-inflicted crash —
// but parsing untrusted input should still be bounded.
const MAX_PKPASS_BYTES = 5 * 1024 * 1024; // 5 MB compressed bundle
const MAX_PASS_JSON_CHARS = 1 * 1024 * 1024; // 1 MB decompressed pass.json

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

  const asset = pick.assets[0];
  // Reject oversized bundles before reading them into memory.
  if (typeof asset.size === 'number' && asset.size > MAX_PKPASS_BYTES) {
    return { ok: false, reason: 'invalid' };
  }

  try {
    const base64 = await FileSystem.readAsStringAsync(asset.uri, {
      encoding: FileSystem.EncodingType.Base64,
    });
    // base64 inflates by ~4/3; guard the decoded size too in case the picker
    // reported no/incorrect `size` (e.g. some content providers).
    if ((base64.length * 3) / 4 > MAX_PKPASS_BYTES) {
      return { ok: false, reason: 'invalid' };
    }
    const zip = await JSZip.loadAsync(base64, { base64: true });
    // Read ONLY the fixed-name entry — never iterate/extract arbitrary paths
    // (no zip-slip surface), and never write anything to disk.
    const entry = zip.file('pass.json');
    if (!entry) return { ok: false, reason: 'invalid' };

    const passJson = await entry.async('string');
    if (passJson.length > MAX_PASS_JSON_CHARS) return { ok: false, reason: 'invalid' };
    const json: unknown = JSON.parse(passJson);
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
