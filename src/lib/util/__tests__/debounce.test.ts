import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { debounce } from '../debounce';

describe('debounce', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('coalesces rapid calls into a single trailing call with the last args', () => {
    const fn = vi.fn();
    const d = debounce(fn, 300);

    d('a');
    d('b');
    d('c');
    expect(fn).not.toHaveBeenCalled();

    vi.advanceTimersByTime(299);
    expect(fn).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1);
    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn).toHaveBeenCalledWith('c');
  });

  it('fires separately for calls spaced further apart than the wait', () => {
    const fn = vi.fn();
    const d = debounce(fn, 300);

    d('first');
    vi.advanceTimersByTime(300);
    d('second');
    vi.advanceTimersByTime(300);

    expect(fn).toHaveBeenCalledTimes(2);
    expect(fn).toHaveBeenNthCalledWith(1, 'first');
    expect(fn).toHaveBeenNthCalledWith(2, 'second');
  });

  it('cancel() prevents a pending call from firing', () => {
    const fn = vi.fn();
    const d = debounce(fn, 300);

    d('x');
    d.cancel();
    vi.advanceTimersByTime(1000);

    expect(fn).not.toHaveBeenCalled();
  });
});
