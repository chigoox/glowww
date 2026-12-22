// In-memory stand-in for the Firestore admin client, covering what the routes use.
// Like the real one, a transaction refuses a read after a write.

const clone = (value) => {
  if (Array.isArray(value)) return value.map(clone);
  if (value && Object.getPrototypeOf(value) === Object.prototype) {
    return Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined).map(([k, v]) => [k, clone(v)]));
  }
  return value;
};

const isPlain = (value) => !!value && Object.getPrototypeOf(value) === Object.prototype;

const mergeInto = (target, source) => {
  for (const [key, value] of Object.entries(source)) {
    if (isPlain(value) && isPlain(target[key])) mergeInto(target[key], value);
    else target[key] = value;
  }
  return target;
};

const readField = (data, field) => field.split('.').reduce((value, key) => value?.[key], data);

const writeField = (data, field, value) => {
  const keys = field.split('.');
  const last = keys.pop();
  let at = data;
  for (const key of keys) at = at[key] = isPlain(at[key]) ? at[key] : {};
  at[last] = value;
};

const comparable = (value) => (value instanceof Date ? value.getTime() : value);

const OPERATORS = {
  '==': (a, b) => a === b,
  '!=': (a, b) => a !== undefined && a !== b,
  '<': (a, b) => a < b,
  '<=': (a, b) => a <= b,
  '>': (a, b) => a > b,
  '>=': (a, b) => a >= b,
  in: (a, b) => b.includes(a),
  'array-contains': (a, b) => Array.isArray(a) && a.includes(b)
};

export function createFakeFirestore(seed = {}) {
  const records = new Map(Object.entries(seed).map(([path, data]) => [path, clone(data)]));
  let nextId = 1;

  const snapshot = (ref) => ({
    id: ref.id,
    ref,
    exists: records.has(ref.path),
    data: () => (records.has(ref.path) ? clone(records.get(ref.path)) : undefined)
  });

  const docRef = (path) => ({
    path,
    id: path.split('/').pop(),
    collection: (name) => collectionRef(`${path}/${name}`),
    get: async () => snapshot(docRef(path)),
    set: async (data, options) => {
      const next = clone(data);
      records.set(path, options?.merge ? mergeInto(clone(records.get(path) || {}), next) : next);
    },
    update: async (data) => {
      if (!records.has(path)) throw new Error(`No document to update: ${path}`);
      const next = clone(records.get(path));
      for (const [field, value] of Object.entries(clone(data))) writeField(next, field, value);
      records.set(path, next);
    },
    delete: async () => { records.delete(path); }
  });

  const query = (path, steps) => ({
    where: (field, op, value) => query(path, [...steps, { type: 'where', field, op, value }]),
    orderBy: (field, direction = 'asc') => {
      if (steps.some((s) => s.type === 'limit')) throw new Error('orderBy after limit is not supported by this fake');
      return query(path, [...steps, { type: 'orderBy', field, direction }]);
    },
    limit: (count) => query(path, [...steps, { type: 'limit', count }]),
    startAfter: (after) => query(path, [...steps, { type: 'startAfter', after }]),
    get: async () => {
      const depth = path.split('/').length + 1;
      let docs = [...records.keys()]
        .filter((key) => key.startsWith(`${path}/`) && key.split('/').length === depth)
        .map((key) => snapshot(docRef(key)));
      for (const step of steps.filter((s) => s.type === 'where')) {
        docs = docs.filter((d) => OPERATORS[step.op](comparable(readField(d.data(), step.field)), comparable(step.value)));
      }
      for (const step of steps.filter((s) => s.type === 'orderBy')) {
        const sign = step.direction === 'desc' ? -1 : 1;
        docs = docs
          .filter((d) => readField(d.data(), step.field) !== undefined)
          .sort((a, b) => {
            const [x, y] = [a, b].map((d) => comparable(readField(d.data(), step.field)));
            return x === y ? 0 : (x < y ? -1 : 1) * sign;
          });
      }
      const after = steps.find((s) => s.type === 'startAfter');
      if (after) docs = docs.slice(docs.findIndex((d) => d.id === after.after.id) + 1);
      const limit = steps.find((s) => s.type === 'limit');
      if (limit) docs = docs.slice(0, limit.count);
      return { docs, empty: docs.length === 0, size: docs.length, forEach: (fn) => docs.forEach(fn) };
    }
  });

  const collectionRef = (path) => ({
    ...query(path, []),
    path,
    doc: (id) => docRef(`${path}/${id ?? `auto-${nextId++}`}`),
    add: async (data) => {
      const ref = docRef(`${path}/auto-${nextId++}`);
      await ref.set(data);
      return ref;
    }
  });

  return {
    collection: collectionRef,
    doc: docRef,
    batch: () => {
      const writes = [];
      return {
        set: (ref, data, options) => writes.push(() => ref.set(data, options)),
        update: (ref, data) => writes.push(() => ref.update(data)),
        delete: (ref) => writes.push(() => ref.delete()),
        commit: async () => { for (const write of writes) await write(); }
      };
    },
    runTransaction: async (work) => {
      const writes = [];
      const result = await work({
        get: async (target) => {
          if (writes.length) throw new Error('Firestore transactions require all reads to be executed before all writes.');
          return target.get();
        },
        set: (ref, data, options) => writes.push(() => ref.set(data, options)),
        update: (ref, data) => writes.push(() => ref.update(data)),
        delete: (ref) => writes.push(() => ref.delete())
      });
      for (const write of writes) await write();
      return result;
    },
    // For assertions and for resetting between tests.
    read: (path) => (records.has(path) ? clone(records.get(path)) : undefined),
    seed: (next) => {
      records.clear();
      for (const [path, data] of Object.entries(next)) records.set(path, clone(data));
    }
  };
}
