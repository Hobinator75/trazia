import { describe, expect, it } from 'vitest';

import { normalizeProfileName } from '../profileName';

describe('normalizeProfileName', () => {
  it('trims surrounding whitespace', () => {
    expect(normalizeProfileName('  Tim  ')).toBe('Tim');
    expect(normalizeProfileName('Tim Hobrlant')).toBe('Tim Hobrlant');
  });

  it('returns null for an empty or whitespace-only draft', () => {
    expect(normalizeProfileName('')).toBeNull();
    expect(normalizeProfileName('   ')).toBeNull();
    expect(normalizeProfileName('\n\t ')).toBeNull();
  });
});
