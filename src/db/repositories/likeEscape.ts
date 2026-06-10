// User-typed search text is embedded into LIKE patterns. The params are
// bound (no injection), but bare `%` and `_` acted as wildcards and made
// searches like "100%" or "A_1" return junk (audit B-15). Every LIKE that
// uses these patterns must carry the matching `ESCAPE '\'` clause.

export const LIKE_ESCAPE_CHAR = '\\';

export function escapeLikePattern(value: string): string {
  return value
    .replaceAll(LIKE_ESCAPE_CHAR, `${LIKE_ESCAPE_CHAR}${LIKE_ESCAPE_CHAR}`)
    .replaceAll('%', `${LIKE_ESCAPE_CHAR}%`)
    .replaceAll('_', `${LIKE_ESCAPE_CHAR}_`);
}
