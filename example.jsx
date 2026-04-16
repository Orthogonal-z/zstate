import React from 'react';
import { Zstate, Zset, Zmany, Zreset, Ztoggle, Zwatch, Zcompute, Zsubscribe } from 'zstate';

export function MyComponent() {
  const state = Zstate({
    data:    Array,    // → []
    loading: Boolean,  // → false
    error:   Error,    // → null
    isOpen:  Boolean,  // → false
    count:   Number,   // → 0
    label:   String,   // → ''
  });

  // ── Zwatch — run a side-effect whenever a key changes ──────────────────────
  Zwatch(state, 'isOpen', (val) => {
    console.log('isOpen changed to', val);
  });

  // ── Zcompute — memoized derived value ──────────────────────────────────────
  const isReady = Zcompute(state, s => !s.loading && s.data.length > 0);
  const summary = Zcompute(state, s => `${s.data.length} items — ${s.label}`);

  // ── Zsubscribe — catch any state change ────────────────────────────────────
  Zsubscribe(state, (changes) => {
    // changes = { isOpen: { prev: false, next: true }, ... }
    console.log('State changed:', changes);
  });

  // ── Zset — update one key ──────────────────────────────────────────────────
  const handleOpen  = () => Zset(state, 'isOpen', true);

  // ── state.set — bound alternative (same result) ───────────────────────────
  const handleClose = () => state.set('isOpen', false);

  // ── Zmany / state.setMany — batch update ──────────────────────────────────
  const fetchData = async () => {
    state.set('loading', true);
    try {
      const res  = await fetch('/api/items');
      const json = await res.json();
      // Update data + loading in one render
      Zmany(state, { data: json, loading: false });
      // or: state.setMany({ data: json, loading: false });
    } catch (err) {
      Zmany(state, { error: err, loading: false });
    }
  };

  // ── Ztoggle / state.toggle — flip a boolean ───────────────────────────────
  const handleToggle = () => Ztoggle(state, 'isOpen');
  // or: state.toggle('isOpen')

  // ── Zreset / state.reset — reset one key or all ───────────────────────────
  const resetCount  = () => Zreset(state, 'count');   // count → 0
  const resetAll    = () => Zreset(state);             // everything → initial
  // or: state.reset('count') / state.reset()

  // ── state.snapshot — plain object copy ────────────────────────────────────
  const handleSave = () => {
    const copy = state.snapshot();  // { data: [...], loading: false, ... }
    localStorage.setItem('draft', JSON.stringify(copy));
  };

  return (
    <div>
      {state.loading && <p>Loading…</p>}
      {state.error   && <p>Error: {state.error.message}</p>}
      {isReady       && <p>Ready! {summary}</p>}

      <button onClick={fetchData}>Fetch</button>
      <button onClick={handleOpen}>Open</button>
      <button onClick={handleClose}>Close</button>
      <button onClick={handleToggle}>Toggle</button>
      <button onClick={resetCount}>Reset count</button>
      <button onClick={resetAll}>Reset all</button>
      <button onClick={handleSave}>Save draft</button>

      <p>Count: {state.count}</p>
      {state.isOpen && <p>Panel is open</p>}
    </div>
  );
}
