import { describe, expect, it } from 'vitest';

import { escapeLikePattern } from '../repositories/likeEscape';

describe('escapeLikePattern (B-15)', () => {
  it('escapes %, _ and the escape char itself', () => {
    expect(escapeLikePattern('100%')).toBe('100\\%');
    expect(escapeLikePattern('A_1')).toBe('A\\_1');
    expect(escapeLikePattern('a\\b')).toBe('a\\\\b');
  });

  it('leaves normal text alone', () => {
    expect(escapeLikePattern('frankfurt')).toBe('frankfurt');
    expect(escapeLikePattern('ICE 123')).toBe('ICE 123');
  });
});
