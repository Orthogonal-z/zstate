import { renderHook, act } from '@testing-library/react';
import {
  Zstate,
  Zset,
  Zmany,
  Zreset,
  Ztoggle,
  Zwatch,
  Zcompute,
  Zsubscribe,
} from '../index';

// ─── Zstate ──────────────────────────────────────────────────────────────────

describe('Zstate — schema defaults', () => {
  it('infers defaults from type constructors', () => {
    const { result } = renderHook(() =>
      Zstate({
        active:  Boolean,
        count:   Number,
        label:   String,
        data:    Array,
        meta:    Object,
        err:     Error,
      }),
    );
    expect(result.current.active).toBe(false);
    expect(result.current.count).toBe(0);
    expect(result.current.label).toBe('');
    expect(result.current.data).toEqual([]);
    expect(result.current.meta).toEqual({});
    expect(result.current.err).toBeNull();
  });

  it('uses direct initial values as-is', () => {
    const { result } = renderHook(() =>
      Zstate({ active: true, count: 42, label: 'hi', data: [1, 2] }),
    );
    expect(result.current.active).toBe(true);
    expect(result.current.count).toBe(42);
    expect(result.current.label).toBe('hi');
    expect(result.current.data).toEqual([1, 2]);
  });

  it('supports mixed constructors and direct values', () => {
    const { result } = renderHook(() =>
      Zstate({ loading: false, data: Array, error: null }),
    );
    expect(result.current.loading).toBe(false);
    expect(result.current.data).toEqual([]);
    expect(result.current.error).toBeNull();
  });
});

// ─── set / Zset ──────────────────────────────────────────────────────────────

describe('set / Zset', () => {
  it('updates a single key', () => {
    const { result } = renderHook(() => Zstate({ count: Number }));

    act(() => { result.current.set('count', 7); });

    expect(result.current.count).toBe(7);
  });

  it('Zset standalone delegates to state.set', () => {
    const { result } = renderHook(() => Zstate({ label: String }));

    act(() => { Zset(result.current, 'label', 'hello'); });

    expect(result.current.label).toBe('hello');
  });

  it('leaves state unchanged when value is identical', () => {
    const { result } = renderHook(() => Zstate({ count: Number, label: String }));

    act(() => { result.current.set('count', 0); }); // same as initial

    // State is still correct and other keys are untouched
    expect(result.current.count).toBe(0);
    expect(result.current.label).toBe('');
  });

  it('set method is stable across renders', () => {
    const { result, rerender } = renderHook(() => Zstate({ count: Number }));
    const first = result.current.set;
    rerender();
    expect(result.current.set).toBe(first);
  });
});

// ─── setMany / Zmany ─────────────────────────────────────────────────────────

describe('setMany / Zmany', () => {
  it('updates multiple keys in one call', () => {
    const { result } = renderHook(() =>
      Zstate({ loading: Boolean, count: Number, label: String }),
    );

    act(() => { result.current.setMany({ loading: true, count: 5 }); });

    expect(result.current.loading).toBe(true);
    expect(result.current.count).toBe(5);
    expect(result.current.label).toBe(''); // untouched
  });

  it('Zmany standalone delegates to state.setMany', () => {
    const { result } = renderHook(() =>
      Zstate({ a: Number, b: Number }),
    );

    act(() => { Zmany(result.current, { a: 1, b: 2 }); });

    expect(result.current.a).toBe(1);
    expect(result.current.b).toBe(2);
  });

  it('leaves state unchanged when all values are identical', () => {
    const { result } = renderHook(() => Zstate({ a: Number, b: Number, c: String }));

    act(() => { result.current.setMany({ a: 0, b: 0 }); }); // both already 0

    expect(result.current.a).toBe(0);
    expect(result.current.b).toBe(0);
    expect(result.current.c).toBe(''); // untouched
  });
});

// ─── reset / Zreset ──────────────────────────────────────────────────────────

describe('reset / Zreset', () => {
  it('resets a single key to its initial value', () => {
    const { result } = renderHook(() =>
      Zstate({ count: Number, label: String }),
    );

    act(() => { result.current.setMany({ count: 99, label: 'changed' }); });
    act(() => { result.current.reset('count'); });

    expect(result.current.count).toBe(0);
    expect(result.current.label).toBe('changed'); // untouched
  });

  it('resets all keys when called without argument', () => {
    const { result } = renderHook(() =>
      Zstate({ count: Number, label: String, active: Boolean }),
    );

    act(() => { result.current.setMany({ count: 5, label: 'x', active: true }); });
    act(() => { result.current.reset(); });

    expect(result.current.count).toBe(0);
    expect(result.current.label).toBe('');
    expect(result.current.active).toBe(false);
  });

  it('Zreset standalone delegates to state.reset', () => {
    const { result } = renderHook(() => Zstate({ count: Number }));

    act(() => { result.current.set('count', 10); });
    act(() => { Zreset(result.current, 'count'); });

    expect(result.current.count).toBe(0);
  });

  it('leaves state unchanged when key is already at initial value', () => {
    const { result } = renderHook(() => Zstate({ count: Number, label: String }));

    act(() => { result.current.reset('count'); }); // already 0

    expect(result.current.count).toBe(0);
    expect(result.current.label).toBe(''); // untouched
  });

  it('preserves initial value after subsequent resets', () => {
    const { result } = renderHook(() => Zstate({ count: 10 }));

    act(() => { result.current.set('count', 99); });
    act(() => { result.current.reset('count'); });
    expect(result.current.count).toBe(10);

    act(() => { result.current.set('count', 55); });
    act(() => { result.current.reset(); });
    expect(result.current.count).toBe(10);
  });
});

// ─── toggle / Ztoggle ────────────────────────────────────────────────────────

describe('toggle / Ztoggle', () => {
  it('flips a boolean key', () => {
    const { result } = renderHook(() => Zstate({ active: Boolean }));

    act(() => { result.current.toggle('active'); });
    expect(result.current.active).toBe(true);

    act(() => { result.current.toggle('active'); });
    expect(result.current.active).toBe(false);
  });

  it('Ztoggle standalone delegates to state.toggle', () => {
    const { result } = renderHook(() => Zstate({ active: Boolean }));

    act(() => { Ztoggle(result.current, 'active'); });

    expect(result.current.active).toBe(true);
  });
});

// ─── snapshot ────────────────────────────────────────────────────────────────

describe('snapshot', () => {
  it('returns a plain-object copy of current state', () => {
    const { result } = renderHook(() =>
      Zstate({ count: Number, label: String }),
    );

    act(() => { result.current.set('count', 3); });

    const snap = result.current.snapshot();
    expect(snap).toEqual({ count: 3, label: '' });
  });

  it('snapshot is a copy — mutations do not affect state', () => {
    const { result } = renderHook(() => Zstate({ count: Number }));

    const snap = result.current.snapshot();
    (snap as Record<string, unknown>).count = 999;

    expect(result.current.count).toBe(0); // state unchanged
  });

  it('snapshot method is stable across renders', () => {
    const { result, rerender } = renderHook(() => Zstate({ count: Number }));
    const first = result.current.snapshot;
    rerender();
    expect(result.current.snapshot).toBe(first);
  });
});

// ─── Zwatch ──────────────────────────────────────────────────────────────────

describe('Zwatch', () => {
  it('fires immediately on mount with the initial value', () => {
    const cb = jest.fn();
    renderHook(() => {
      const state = Zstate({ isOpen: Boolean });
      Zwatch(state, 'isOpen', cb);
      return state;
    });

    expect(cb).toHaveBeenCalledTimes(1);
    expect(cb).toHaveBeenCalledWith(false);
  });

  it('fires again when the watched key changes', () => {
    const cb = jest.fn();
    const { result } = renderHook(() => {
      const state = Zstate({ isOpen: Boolean });
      Zwatch(state, 'isOpen', cb);
      return state;
    });

    act(() => { result.current.set('isOpen', true); });

    expect(cb).toHaveBeenCalledTimes(2);
    expect(cb).toHaveBeenLastCalledWith(true);
  });

  it('does not fire when an unrelated key changes', () => {
    const cb = jest.fn();
    const { result } = renderHook(() => {
      const state = Zstate({ isOpen: Boolean, count: Number });
      Zwatch(state, 'isOpen', cb);
      return state;
    });

    cb.mockClear();
    act(() => { result.current.set('count', 5); });

    expect(cb).not.toHaveBeenCalled();
  });

  it('always calls the latest callback (no stale closure)', () => {
    let callbackVersion = 1;
    const received: number[] = [];

    const { result } = renderHook(() => {
      const state = Zstate({ count: Number });
      const version = callbackVersion;
      Zwatch(state, 'count', () => { received.push(version); });
      return state;
    });

    callbackVersion = 2;
    act(() => { result.current.set('count', 1); });

    expect(received[received.length - 1]).toBe(2);
  });
});

// ─── Zcompute ────────────────────────────────────────────────────────────────

describe('Zcompute', () => {
  it('returns the selector result', () => {
    const { result } = renderHook(() => {
      const state = Zstate({ count: Number });
      const doubled = Zcompute(state, s => (s.count as number) * 2);
      return { state, doubled };
    });

    expect(result.current.doubled).toBe(0);
  });

  it('recomputes when a dependency changes', () => {
    const { result } = renderHook(() => {
      const state = Zstate({ count: Number });
      const doubled = Zcompute(state, s => (s.count as number) * 2);
      return { state, doubled };
    });

    act(() => { result.current.state.set('count', 5); });

    expect(result.current.doubled).toBe(10);
  });

  it('does not recompute when state is identical', () => {
    const selector = jest.fn((s: { count: unknown }) => (s.count as number) * 2);
    const { result } = renderHook(() => {
      const state = Zstate({ count: Number });
      const doubled = Zcompute(state, selector);
      return { state, doubled };
    });

    const callsBefore = selector.mock.calls.length;
    act(() => { result.current.state.set('count', 0); }); // same value → no re-render → no recompute

    expect(selector.mock.calls.length).toBe(callsBefore);
  });

  it('supports multi-key derived values', () => {
    const { result } = renderHook(() => {
      const state = Zstate({ first: String, last: String });
      const full = Zcompute(state, s => `${s.first} ${s.last}`);
      return { state, full };
    });

    act(() => { result.current.state.setMany({ first: 'John', last: 'Doe' }); });

    expect(result.current.full).toBe('John Doe');
  });
});

// ─── Zsubscribe ──────────────────────────────────────────────────────────────

describe('Zsubscribe', () => {
  it('fires with a changes map when a key changes', () => {
    const cb = jest.fn();
    const { result } = renderHook(() => {
      const state = Zstate({ count: Number });
      Zsubscribe(state, cb);
      return state;
    });

    act(() => { result.current.set('count', 5); });

    expect(cb).toHaveBeenCalledWith({ count: { prev: 0, next: 5 } });
  });

  it('reports only changed keys, not the whole state', () => {
    const cb = jest.fn();
    const { result } = renderHook(() => {
      const state = Zstate({ a: Number, b: Number });
      Zsubscribe(state, cb);
      return state;
    });

    act(() => { result.current.set('a', 99); });

    expect(cb).toHaveBeenCalledTimes(1);
    const changes = cb.mock.calls[0][0];
    expect(Object.keys(changes)).toEqual(['a']);
    expect(changes.b).toBeUndefined();
  });

  it('includes correct prev and next values', () => {
    const cb = jest.fn();
    const { result } = renderHook(() => {
      const state = Zstate({ count: Number });
      Zsubscribe(state, cb);
      return state;
    });

    act(() => { result.current.set('count', 3); });
    act(() => { result.current.set('count', 7); });

    const lastCall = cb.mock.calls[cb.mock.calls.length - 1][0];
    expect(lastCall.count).toEqual({ prev: 3, next: 7 });
  });

  it('does not fire when value is set to its current value', () => {
    const cb = jest.fn();
    const { result } = renderHook(() => {
      const state = Zstate({ count: Number });
      Zsubscribe(state, cb);
      return state;
    });

    // set to the same value — reducer bails out (same reference), no re-render, no effect
    act(() => { result.current.set('count', 0); });

    expect(cb).not.toHaveBeenCalled(); // neither on mount nor on no-op set
  });

  it('always calls the latest callback (no stale closure)', () => {
    let version = 1;
    const received: number[] = [];

    const { result } = renderHook(() => {
      const state = Zstate({ count: Number });
      const v = version;
      Zsubscribe(state, () => { received.push(v); });
      return state;
    });

    version = 2;
    act(() => { result.current.set('count', 1); });

    expect(received[received.length - 1]).toBe(2);
  });
});
