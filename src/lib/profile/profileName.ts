// Normalizes a profile-name draft from the editor: trims surrounding
// whitespace, and treats an all-empty result as "no name" (null) so the UI
// falls back to the default label instead of storing a blank string.
export function normalizeProfileName(draft: string): string | null {
  const trimmed = draft.trim();
  return trimmed.length > 0 ? trimmed : null;
}
