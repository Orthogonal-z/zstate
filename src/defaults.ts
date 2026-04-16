const KNOWN_TYPES = new Set<unknown>([Boolean, Number, String, Array, Object, Error, Date]);

/** Returns true if the schema value is a type constructor, not a direct initial value. */
export function isType(val: unknown): val is new (...args: unknown[]) => unknown {
  return KNOWN_TYPES.has(val);
}

/**
 * Returns the default value for a given JS constructor type.
 * Reference types (Array, Object) always return a fresh instance.
 */
export function getDefault(type: unknown): unknown {
  if (type === Boolean) return false;
  if (type === Number)  return 0;
  if (type === String)  return '';
  if (type === Array)   return [];
  if (type === Object)  return {};
  if (type === Date)    return new Date();
  return null;
}

/**
 * Resolve the initial value for a schema entry.
 * - Type constructor  → use type default  (e.g. Boolean → false)
 * - Anything else     → use it directly   (e.g. true, null, 42, { covered: [] })
 */
export function resolveInitial(schemaValue: unknown): unknown {
  return isType(schemaValue) ? getDefault(schemaValue) : schemaValue;
}
