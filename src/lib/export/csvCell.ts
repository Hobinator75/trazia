// Pure CSV cell serialisation — kept free of native imports so it is unit-
// testable under vitest (csv.ts itself pulls in expo-file-system/-sharing).

export const csvCell = (value: unknown): string => {
  if (value === null || value === undefined) return '';
  let str = String(value).replace(/\r?\n/g, ' ');
  // Spreadsheet-formula-injection guard (audit S-8): a notes field like
  // "=HYPERLINK(...)" would execute when the export is opened in Excel/
  // Sheets. Plain numbers (e.g. distance, negative deltas) are left intact.
  const isPlainNumber = /^-?\d+(\.\d+)?$/.test(str);
  if (!isPlainNumber && /^[=+\-@\t]/.test(str)) {
    str = `'${str}`;
  }
  return /[",;]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
};
