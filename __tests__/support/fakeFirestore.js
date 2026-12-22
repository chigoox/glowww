// In-memory stand-in for the Firestore admin client, covering what the routes use.
// Like the real one, a transaction refuses a read after a write, `undefined` can't be
// saved, dates come back as Timestamps, and dates only compare with dates.
import { Timestamp } from 'firebase-admin/firestore';

const clone = (value) => {
  if (value === undefined) throw new Error('Cannot use "undefined" as a Firestore value');
  if (value instanceof Date) return Timestamp.fromDate(value);
  if (Array.isArray(value)) return value.map(clone);
  if (value && Object.getPrototypeOf(value) === Object.prototype) {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, clone(v)]));
  }
  return value;
};

const isPlain = (value) => !!value && Object.getPrototypeOf(value) === Object.prototype;

const mergeInto = (target, source) => {
  for (const [key, value] of Object.entries(source)) {
    if (value?.methodName === 'FieldValue.delete') delete target[key];
    else if (isPlain(value) && isPlain(target[key])) mergeInto(target[key], value);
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
  if (value?.methodName === 'FieldValue.delete') delete at[last];
  else at[last] = value;
};

// FieldValue.increment() and friends, applied the way the server would.
const applied = (value, before) => {
  switch (value?.methodName) {
    case 'FieldValue.serverTimestamp': return Timestamp.now();
    case 'FieldValue.increment': return (typeof before === 'number' ? before : 0) + value.operand;
    case 'FieldValue.arrayUnion': return [...new Set([...(before || []), ...value.elements])];
    case 'FieldValue.arrayRemove': return (before || []).filter((item) => !value.elements.includes(item));
    default: return value;
  }
};

const applyAll = (data, before) => Object.fromEntries(Object.entries(data).map(([key, value]) => (
  [key, isPlain(value) ? applyAll(value, before?.[key]) : applied(value, before?.[key])]
)));

const comparable = (value) => {
  if (value instanceof Date) return value.getTime();
  return value instanceof Timestamp ? value.toMillis() : value;
};

const kind = (value) => (value instanceof Date || value instanceof Timestamp ? 'date' : typeof value);

const matches = (op, stored, asked) => (
  /^[<>]/.test(op) && kind(stored) !== kind(asked) ? false : OPERATORS[op](comparable(stored), comparable(asked))
);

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
    get parent() { return collectionRef(path.split('/').slice(0, -1).join('/')); },
    collection: (name) => collectionRef(`${path}/${name}`),
    get: async () => snapshot(docRef(path)),
    set: async (data, options) => {
      const next = applyAll(clone(data), options?.merge ? records.get(path) : undefined);
      records.set(path, options?.merge ? mergeInto(clone(records.get(path) || {}), next) : next);
    },
    update: async (data) => {
      if (!Object.keys(data).length) throw new Error('At least one field must be updated.');
      if (!records.has(path)) throw new Error(`No document to update: ${path}`);
      const next = clone(records.get(path));
      for (const [field, value] of Object.entries(clone(data))) {
        writeField(next, field, isPlain(value) ? applyAll(value) : applied(value, readField(next, field)));
      }
      records.set(path, next);
    },
    delete: async () => { records.delete(path); }
  });

  // `path` is a collection, or `**/name` for every collection with that name.
  const query = (path, steps) => ({
    count: () => ({ get: () => counted(query(path, steps)) }),
    aggregate: (spec) => ({ get: async () => summarised(await query(path, steps).get(), spec) }),
    where: (field, op, value) => query(path, [...steps, { type: 'where', field, op, value }]),
    orderBy: (field, direction = 'asc') => {
      if (steps.some((s) => s.type === 'limit')) throw new Error('orderBy after limit is not supported by this fake');
      return query(path, [...steps, { type: 'orderBy', field, direction }]);
    },
    limit: (count) => query(path, [...steps, { type: 'limit', count }]),
    select: (...fields) => query(path, [...steps, { type: 'select', fields }]),
    startAfter: (after) => query(path, [...steps, { type: 'startAfter', after }]),
    get: async () => {
      const parentOf = (key) => key.split('/').slice(0, -1);
      let docs = [...records.keys()]
        .filter((key) => (path.startsWith('**/') ? `**/${parentOf(key).pop()}` : parentOf(key).join('/')) === path)
        .map((key) => snapshot(docRef(key)));
      for (const step of steps.filter((s) => s.type === 'where')) {
        docs = docs.filter((d) => matches(step.op, readField(d.data(), step.field), step.value));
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
      const select = steps.find((s) => s.type === 'select');
      if (select) docs = docs.map((d) => ({ ...d, data: () => Object.fromEntries(Object.entries(d.data()).filter(([field]) => select.fields.includes(field))) }));
      return { docs, empty: docs.length === 0, size: docs.length, forEach: (fn) => docs.forEach(fn) };
    }
  });

  const counted = async (q) => {
    const { size } = await q.get();
    return { data: () => ({ count: size }) };
  };

  const summarised = ({ docs }, spec) => {
    const numbers = (field) => docs.map((d) => readField(d.data(), field)).filter((n) => typeof n === 'number');
    const total = (field) => numbers(field).reduce((sum, n) => sum + n, 0);
    const answers = {
      count: () => docs.length,
      sum: (field) => total(field),
      avg: (field) => (numbers(field).length ? total(field) / numbers(field).length : null)
    };
    return { data: () => Object.fromEntries(Object.entries(spec).map(([key, { aggregateType, _field }]) => [key, answers[aggregateType](_field)])) };
  };

  const collectionRef = (path) => ({
    ...query(path, []),
    path,
    get parent() { return path.includes('/') ? docRef(path.split('/').slice(0, -1).join('/')) : null; },
    doc: (id) => docRef(`${path}/${id ?? `auto-${nextId++}`}`),
    add: async (data) => {
      const ref = docRef(`${path}/auto-${nextId++}`);
      await ref.set(data);
      return ref;
    }
  });

  return {
    collection: collectionRef,
    collectionGroup: (name) => query(`**/${name}`, []),
    doc: docRef,
    recursiveDelete: async ({ path }) => {
      for (const key of [...records.keys()]) if (key === path || key.startsWith(`${path}/`)) records.delete(key);
    },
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
