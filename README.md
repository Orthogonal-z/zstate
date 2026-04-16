# zstate

Simple, expressive component state for React and React Native.

Declare all your component state in one call. No reducers, no boilerplate, no context. Just a clean schema and a handful of functions.

```tsx
const state = Zstate({ loading: Boolean, data: Array, error: Error });

state.loading          // false
state.set('loading', true)
state.toggle('loading')
state.reset()
```

---

## Installation

```bash
npm install zstate
# or
yarn add zstate
# or
pnpm add zstate
```

Requires React ≥ 16.8 (hooks). Works with React Native out of the box — no DOM dependencies.

---

## Quick Start

```tsx
import { Zstate, Zset, Zmany, Zreset, Ztoggle, Zwatch, Zcompute, Zsubscribe } from 'zstate';

function MyComponent() {
  const state = Zstate({
    loading: Boolean,   
    data:    Array,    
    error:   Error,    
    isOpen:  Boolean,  
    count:   Number,   
    label:   String,   
  });

  return (
    <div>
      {state.loading && <p>Loading…</p>}
      <button onClick={() => state.toggle('isOpen')}>Toggle</button>
      <button onClick={() => state.reset()}>Reset all</button>
    </div>
  );
}
```

---

## Schema

Schema values can be **type constructors** (Zstate infers the default) or **direct initial values** (used as-is).

| Constructor | Default | Direct value example |
|-------------|---------|----------------------|
| `Boolean`   | `false` | `true`               |
| `Number`    | `0`     | `42`                 |
| `String`    | `''`    | `'hello'`            |
| `Array`     | `[]`    | `[1, 2, 3]`          |
| `Object`    | `{}`    | `{ page: 1 }`        |
| `Error`     | `null`  | —                    |
| `Date`      | `new Date()` | —               |
| Any class   | `null`  | —                    |

```tsx

const state = Zstate({ loading: Boolean });        
const state = Zstate({ loading: false });          
const state = Zstate({ loading: true, data: Array }); 
```

---

## API

### `Zstate(schema)`

Declares all component state. Must be called at component top level (it uses hooks internally).

```tsx
const state = Zstate({
  count:   Number,
  name:    String,
  active:  Boolean,
  filters: { page: 1, size: 20 }, 
});

state.count  
state.name   
state.active 
state.filters 
```

---

### `Zset` / `state.set`

Set a single key.

```tsx
Zset(state, 'count', 5);
// or
state.set('count', 5);
```

If the new value is identical to the current one (`Object.is`), no re-render is triggered.

---

### `Zmany` / `state.setMany`

Update multiple keys in one render (batched).

```tsx
Zmany(state, { loading: false, data: items });
// or
state.setMany({ loading: false, data: items });
```

Only triggers a re-render if at least one value actually changed.

---

### `Zreset` / `state.reset`

Reset one key — or all keys — back to their initial value.

```tsx
Zreset(state, 'count');   // reset just count → 0
Zreset(state);             // reset everything
// or
state.reset('count');
state.reset();
```

---

### `Ztoggle` / `state.toggle`

Flip a boolean key.

```tsx
Ztoggle(state, 'isOpen');
// or
state.toggle('isOpen');
```

TypeScript enforces that only boolean keys are accepted.

---

### `state.snapshot()`

Returns a plain-object copy of the current state. Useful for serialization.

```tsx
const copy = state.snapshot();
localStorage.setItem('draft', JSON.stringify(copy));
```

---

### `Zwatch(state, key, callback)`

Hook — runs a callback whenever a specific key changes.

```tsx
Zwatch(state, 'isOpen', (val) => {
  console.log('isOpen changed to', val);
});
```

Always fires on initial mount, then on every subsequent change. The callback always receives the latest value.

---

### `Zcompute(state, selector)`

Hook — memoized derived value. Only recomputes when state values change.

```tsx
const isReady = Zcompute(state, s => !s.loading && s.data.length > 0);
const summary = Zcompute(state, s => `${s.data.length} items — ${s.label}`);
```

Equivalent to a `useMemo` scoped to the entire state.

---

### `Zsubscribe(state, callback)`

Hook — fires on any state change with a map of what changed.

```tsx
Zsubscribe(state, (changes) => {
  // changes = { isOpen: { prev: false, next: true } }
  console.log('Changed keys:', Object.keys(changes));
});
```

Only fires when something actually changed. Each entry contains `{ prev, next }`.

---

## Full Example

```tsx
import { Zstate, Zmany, Ztoggle, Zreset, Zwatch, Zcompute, Zsubscribe } from 'zstate';

function ItemList() {
  const state = Zstate({
    data:    Array,
    loading: Boolean,
    error:   Error,
    isOpen:  Boolean,
  });

  // Side-effect when panel opens/closes
  Zwatch(state, 'isOpen', (open) => {
    document.title = open ? 'Panel Open' : 'App';
  });

  // Derived value — recomputes only when loading or data changes
  const isReady = Zcompute(state, s => !s.loading && s.data.length > 0);

  // Log all state changes during development
  Zsubscribe(state, (changes) => {
    if (process.env.NODE_ENV !== 'production') console.log('[state]', changes);
  });

  const fetchData = async () => {
    state.set('loading', true);
    try {
      const res = await fetch('/api/items');
      Zmany(state, { data: await res.json(), loading: false });
    } catch (err) {
      Zmany(state, { error: err as Error, loading: false });
    }
  };

  return (
    <div>
      {state.loading && <p>Loading…</p>}
      {state.error   && <p>Error: {state.error.message}</p>}
      {isReady       && <p>{state.data.length} items loaded</p>}

      <button onClick={fetchData}>Fetch</button>
      <button onClick={() => Ztoggle(state, 'isOpen')}>Toggle Panel</button>
      <button onClick={() => Zreset(state)}>Reset</button>
    </div>
  );
}
```

---

## TypeScript

Full TypeScript support with no extra setup. Types are inferred directly from your schema.

```tsx
const state = Zstate({
  count:  Number,
  label:  String,
  active: Boolean,
});

state.set('count', 'oops');     // TS error — expected number
state.toggle('count');           // TS error — count is not boolean
state.set('unknown', 1);        // TS error — unknown key
```

All exported utility types are available if needed:

```tsx
import type { ZstateObject, ZValues, ZSchema, Infer } from 'zstate';
```

---

## React Native

No configuration needed. Zstate has no DOM dependencies and works identically in React Native.

---

## Performance

Zstate is designed to avoid unnecessary work:

- **No re-render on same value** — `set`, `setMany`, and `reset` use `Object.is` equality. Setting a key to its current value is a no-op at the React level.
- **Batched updates** — `setMany` updates all keys in a single dispatch.
- **Stable method references** — `set`, `setMany`, `reset`, `toggle`, and `snapshot` never change identity, so they're safe to pass to `React.memo` children without causing re-renders.
- **Memoized derivations** — `Zcompute` only recomputes when state values actually change.

---

## License

MIT
