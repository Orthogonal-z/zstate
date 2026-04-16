import { useEffect, useMemo, useCallback, useRef, useReducer } from 'react';
import { resolveInitial } from './defaults';

// ─── Types ────────────────────────────────────────────────────────────────────

/** All type constructors Zstate understands natively. */
export type ZConstructor =
  | BooleanConstructor
  | NumberConstructor
  | StringConstructor
  | ArrayConstructor
  | ObjectConstructor
  | ErrorConstructor
  | (new (...args: any[]) => any); // eslint-disable-line @typescript-eslint/no-explicit-any

/** A schema value is either a constructor or a direct initial value. */
export type ZSchemaValue =
  | ZConstructor
  | boolean
  | number
  | string
  | null
  | undefined
  | unknown[]
  | Record<string, unknown>;

/** A Zstate schema — keys map to constructors or direct initial values. */
export type ZSchema = Record<string, ZSchemaValue>;

/** Map a schema value to its runtime type. */
export type Infer<T> =
  T extends BooleanConstructor   ? boolean :
  T extends NumberConstructor    ? number  :
  T extends StringConstructor    ? string  :
  T extends ArrayConstructor     ? unknown[] :
  T extends ObjectConstructor    ? Record<string, unknown> :
  T extends ErrorConstructor     ? Error | null :
  T extends new (...args: any[]) => infer I ? I | null : // eslint-disable-line @typescript-eslint/no-explicit-any
  // Direct values — widen literals so `count: 0` gives `number`, not `0`
  T extends boolean ? boolean :
  T extends number  ? number  :
  T extends string  ? string  :
  T;

/** Plain state values extracted from a schema (no methods). */
export type ZValues<S extends ZSchema> = { [K in keyof S]: Infer<S[K]> };

/** Full object returned by Zstate(): values + mutation methods. */
export type ZstateObject<S extends ZSchema> = ZValues<S> & {
  /** Set a single key. */
  set<K extends keyof S>(key: K, value: Infer<S[K]>): void;

  /** Update multiple keys in one render (batched). */
  setMany(updates: Partial<ZValues<S>>): void;

  /** Reset one key (or all keys) back to their initial value. */
  reset(key?: keyof S): void;

  /** Flip a boolean key. */
  toggle(key: { [K in keyof S]: Infer<S[K]> extends boolean ? K : never }[keyof S]): void;

  /** Return a plain-object snapshot of the current state. */
  snapshot(): ZValues<S>;
};

// ─── Internal: module-level reducer ──────────────────────────────────────────
// Defined outside any component — never recreated on re-render.
// Object.is bail-outs prevent React from scheduling a re-render when the
// value hasn't actually changed (current useState approach always produced
// a new object reference, so React couldn't bail out).

type ZAction =
  | { type: 'set';     key: string; value: unknown }
  | { type: 'setMany'; updates: Record<string, unknown> }
  | { type: 'reset';   key?: string; initial: Record<string, unknown> }
  | { type: 'toggle';  key: string };

function zReducer(
  state: Record<string, unknown>,
  action: ZAction,
): Record<string, unknown> {
  switch (action.type) {
    case 'set': {
      // Same value → return identical reference → React skips re-render
      if (Object.is(state[action.key], action.value)) return state;
      return { ...state, [action.key]: action.value };
    }
    case 'setMany': {
      // All values unchanged → bail out entirely
      let dirty = false;
      for (const k of Object.keys(action.updates)) {
        if (!Object.is(state[k], action.updates[k])) { dirty = true; break; }
      }
      if (!dirty) return state;
      return { ...state, ...action.updates };
    }
    case 'reset': {
      const { key, initial } = action;
      if (key !== undefined) {
        if (Object.is(state[key], initial[key])) return state;
        return { ...state, [key]: initial[key] };
      }
      return { ...initial };
    }
    case 'toggle':
      return { ...state, [action.key]: !state[action.key] };
  }
}

// ─── Hidden symbol (stores schema keys without polluting the object) ──────────
const $$keys = Symbol('zstate.keys');

// ─── Zstate ──────────────────────────────────────────────────────────────────
/**
 * Declare all component state in one call.
 *
 * Schema values can be:
 *   - A JS type constructor  → Zstate infers the default  (Boolean→false, Array→[], etc.)
 *   - A direct initial value → used as-is                 (true, null, 42, {covered:[]})
 *
 * @example
 * // Type constructors
 * const state = Zstate({ loading: Boolean, data: Array, error: Error });
 *
 * // Direct values
 * const state = Zstate({ loading: true, count: 0, filters: { page: 1 } });
 *
 * // Mixed
 * const state = Zstate({ loading: true, data: Array, error: null });
 */
export function Zstate<S extends ZSchema>(schema: S): ZstateObject<S> {
  const schemaKeys = Object.keys(schema);

  // Single initial computation — shared with useReducer init and reset().
  // Previously computed twice (once for useState, once for initialRef).
  const initialRef = useRef<Record<string, unknown> | null>(null);
  if (initialRef.current === null) {
    const init: Record<string, unknown> = {};
    for (const key of schemaKeys) init[key] = resolveInitial(schema[key]);
    initialRef.current = init;
  }

  const [values, dispatch] = useReducer(
    zReducer as unknown as React.Reducer<ZValues<S>, ZAction>,
    initialRef.current as ZValues<S>,
  );

  // Stable ref to latest values — lets snapshot() hold a permanent [] dep
  // instead of a new function reference every time values change.
  const valuesRef = useRef(values);
  valuesRef.current = values;

  // ── Stable bound methods — all deps [] because they close over only
  //    dispatch (permanently stable) and refs (stable identity) ─────────────
  const set = useCallback(<K extends keyof S>(key: K, value: Infer<S[K]>) => {
    if (process.env.NODE_ENV !== 'production' && !schemaKeys.includes(key as string)) {
      console.warn(`[Zstate] Unknown key "${String(key)}". Known keys: ${schemaKeys.join(', ')}`);
    }
    dispatch({ type: 'set', key: key as string, value });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const setMany = useCallback((updates: Partial<ZValues<S>>) => {
    dispatch({ type: 'setMany', updates: updates as Record<string, unknown> });
  }, []);

  const reset = useCallback((key?: keyof S) => {
    // initialRef.current is read at call time, not captured at creation time
    dispatch({ type: 'reset', key: key as string | undefined, initial: initialRef.current! });
  }, []);

  const toggle = useCallback((key: keyof S) => {
    dispatch({ type: 'toggle', key: key as string });
  }, []);

  // Permanently stable — reads through valuesRef at the moment of the call
  const snapshot = useCallback((): ZValues<S> => ({ ...valuesRef.current }) as ZValues<S>, []);

  // ── Build result object ───────────────────────────────────────────────────
  const result = { ...values, set, setMany, reset, toggle, snapshot } as ZstateObject<S>;
  Object.defineProperty(result, $$keys, { value: schemaKeys, enumerable: false });
  return result;
}

// ─── Standalone helpers ───────────────────────────────────────────────────────

/** Set a single key. Equivalent to `state.set(key, value)`. */
export function Zset<S extends ZSchema, K extends keyof S>(
  stateObj: ZstateObject<S>,
  key: K,
  value: Infer<S[K]>
): void {
  stateObj.set(key, value);
}

/** Update multiple keys in one render. Equivalent to `state.setMany(updates)`. */
export function Zmany<S extends ZSchema>(
  stateObj: ZstateObject<S>,
  updates: Partial<ZValues<S>>
): void {
  stateObj.setMany(updates);
}

/** Reset one key (or all) to its initial value. Equivalent to `state.reset(key?)`. */
export function Zreset<S extends ZSchema>(
  stateObj: ZstateObject<S>,
  key?: keyof S
): void {
  stateObj.reset(key);
}

/** Flip a boolean key. Equivalent to `state.toggle(key)`. */
export function Ztoggle<S extends ZSchema>(
  stateObj: ZstateObject<S>,
  key: { [K in keyof S]: Infer<S[K]> extends boolean ? K : never }[keyof S]
): void {
  stateObj.toggle(key);
}

// ─── Hooks ────────────────────────────────────────────────────────────────────

/**
 * Hook — run a callback whenever a specific key changes.
 * Must be called at component top level.
 *
 * @example
 * Zwatch(state, 'isOpen', (val) => console.log('changed to', val));
 */
export function Zwatch<S extends ZSchema, K extends keyof S>(
  stateObj: ZstateObject<S>,
  key: K,
  callback: (value: Infer<S[K]>) => void
): void {
  const value = stateObj[key] as Infer<S[K]>;
  const cbRef = useRef(callback);
  cbRef.current = callback;

  useEffect(() => {
    cbRef.current(value);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
}

/**
 * Hook — memoized derived value from state.
 * Re-computes only when state values change.
 *
 * @example
 * const isReady = Zcompute(state, s => !s.loading && s.data.length > 0);
 */
export function Zcompute<S extends ZSchema, R>(
  stateObj: ZstateObject<S>,
  selector: (state: ZValues<S>) => R
): R {
  const keys: string[] = (stateObj as unknown as Record<symbol, string[]>)[$$keys] ?? [];
  const deps = keys.map(k => (stateObj as Record<string, unknown>)[k]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => selector(stateObj), deps);
}

/**
 * Hook — fires on any state change with a map of `{ key: { prev, next } }`.
 *
 * @example
 * Zsubscribe(state, (changes) => {
 *   // changes = { isOpen: { prev: false, next: true } }
 *   console.log(changes);
 * });
 */
export function Zsubscribe<S extends ZSchema>(
  stateObj: ZstateObject<S>,
  callback: (changes: Partial<{ [K in keyof S]: { prev: Infer<S[K]>; next: Infer<S[K]> } }>) => void
): void {
  const keys: string[] = (stateObj as unknown as Record<symbol, string[]>)[$$keys] ?? [];
  const deps = keys.map(k => (stateObj as Record<string, unknown>)[k]);
  const prevRef = useRef<Record<string, unknown> | null>(null);
  const cbRef = useRef(callback);
  cbRef.current = callback;

  useEffect(() => {
    const obj = stateObj as Record<string, unknown>;

    // On mount: seed prevRef with the initial values and skip the callback —
    // there is no "change" on the first render, just the initial state.
    if (prevRef.current === null) {
      const snap: Record<string, unknown> = {};
      for (const key of keys) snap[key] = obj[key];
      prevRef.current = snap;
      return;
    }

    const changes: Record<string, { prev: unknown; next: unknown }> = {};
    let hasChanges = false;
    for (const key of keys) {
      const next = obj[key];
      if (!Object.is(prevRef.current[key], next)) {
        changes[key] = { prev: prevRef.current[key], next };
        hasChanges = true;
      }
    }
    if (hasChanges) {
      cbRef.current(changes as Partial<{ [K in keyof S]: { prev: Infer<S[K]>; next: Infer<S[K]> } }>);
    }
    // Snapshot only state values — previously { ...stateObj } also copied methods into prevRef
    const snap: Record<string, unknown> = {};
    for (const key of keys) snap[key] = obj[key];
    prevRef.current = snap;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}
