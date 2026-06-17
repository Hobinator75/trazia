import { describe, expect, it } from 'vitest';

import { parsePassJson } from '../pkpass';

const BCBP = 'M1DESMARAIS/LUC       EABC123 YULFRAAC 0834 226F001A0025 100';

describe('parsePassJson', () => {
  it('reads the barcode from the current barcodes[] schema', () => {
    const result = parsePassJson({
      barcodes: [{ message: BCBP, format: 'PKBarcodeFormatAztec', messageEncoding: 'iso-8859-1' }],
      relevantDate: '2026-08-14T08:34Z',
    });
    expect(result).toEqual({ ok: true, message: BCBP, anchorYear: 2026 });
  });

  it('falls back to the legacy single barcode object', () => {
    const result = parsePassJson({
      barcode: { message: BCBP, format: 'PKBarcodeFormatPDF417' },
    });
    expect(result.ok).toBe(true);
    expect(result.message).toBe(BCBP);
    expect(result.anchorYear).toBeUndefined();
  });

  it('prefers the first barcode entry that actually carries a message', () => {
    const result = parsePassJson({
      barcodes: [{ format: 'PKBarcodeFormatQR' }, { message: BCBP }],
    });
    expect(result.message).toBe(BCBP);
  });

  it('uses expirationDate as a year anchor when relevantDate is missing', () => {
    const result = parsePassJson({
      barcodes: [{ message: BCBP }],
      expirationDate: '2025-12-31T23:59:59Z',
    });
    expect(result.anchorYear).toBe(2025);
  });

  it('returns an error when there is no barcode', () => {
    expect(parsePassJson({ relevantDate: '2026-01-01' }).ok).toBe(false);
    expect(parsePassJson({ barcodes: [] }).ok).toBe(false);
    expect(parsePassJson({ barcode: { message: '' } }).ok).toBe(false);
  });

  it('returns an error for non-object input', () => {
    expect(parsePassJson(null).ok).toBe(false);
    expect(parsePassJson('nope').ok).toBe(false);
    expect(parsePassJson(undefined).ok).toBe(false);
  });

  it('ignores an out-of-range or malformed date', () => {
    const result = parsePassJson({ barcodes: [{ message: BCBP }], relevantDate: 'someday' });
    expect(result.ok).toBe(true);
    expect(result.anchorYear).toBeUndefined();
  });
});
