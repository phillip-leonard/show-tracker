/**
 * A small in-memory stand-in for the Firebase Admin SDK — just the parts
 * the email functions use — so their unit tests exercise the real
 * handlers with no credentials and no network.
 *
 * Supports: doc get/set(merge)/create/update/delete, collection add/doc/where
 * ('==', 'in', '>=', '<=', '<', 'array-contains')/orderBy/limit/select/get, subcollections,
 * collectionGroup().get(), batch(),
 * runTransaction() (optimistic, like the real one: writes are buffered
 * until the callback returns, and the callback is run again if a document
 * it read changed meanwhile). Not a general Firestore emulator.
 */

const crypto = require('crypto');

function clone(v) {
  if (v instanceof Date) return new Date(v.getTime());
  if (Array.isArray(v)) return v.map(clone);
  if (v && typeof v.toMillis === 'function') return v; // a Timestamp
  if (v && typeof v === 'object') {
    const o = {};
    for (const [k, x] of Object.entries(v)) o[k] = clone(x);
    return o;
  }
  return v;
}

function createFakeDb() {
  const store = new Map(); // path → data
  const writes = []; // [op, path] — for asserting nothing was written
  const versions = new Map(); // path → write count, for transaction conflicts
  const bump = (path) => versions.set(path, (versions.get(path) || 0) + 1);

  function docSnap(path) {
    const data = store.get(path);
    return {
      id: path.split('/').pop(),
      exists: data !== undefined,
      ref: docRef(path),
      data: () => (data === undefined ? undefined : clone(data)),
    };
  }

  function docRef(path) {
    return {
      id: path.split('/').pop(),
      path,
      async get() { return docSnap(path); },
      async set(data, opts = {}) {
        writes.push(['set', path]);
        bump(path);
        const prev = store.get(path);
        store.set(path, opts.merge && prev ? { ...prev, ...clone(data) } : clone(data));
      },
      // Like the real create(): fails with code 6 (ALREADY_EXISTS) if the
      // document is there, which is what the followed-band job's dedup
      // relies on.
      async create(data) {
        if (store.has(path)) {
          const err = new Error(`6 ALREADY_EXISTS: Document already exists: ${path}`);
          err.code = 6;
          throw err;
        }
        writes.push(['create', path]);
        bump(path);
        store.set(path, clone(data));
      },
      async update(data) {
        if (!store.has(path)) throw new Error(`No document to update: ${path}`);
        writes.push(['update', path]);
        bump(path);
        store.set(path, { ...store.get(path), ...clone(data) });
      },
      async delete() { writes.push(['delete', path]); bump(path); store.delete(path); },
      collection(name) { return collectionRef(`${path}/${name}`); },
    };
  }

  function query(colPath, filters = [], order = null, max = null) {
    const q = {
      where(field, op, value) { return query(colPath, [...filters, { field, op, value }], order, max); },
      orderBy(field, dir = 'asc') { return query(colPath, filters, { field, dir }, max); },
      limit(n) { return query(colPath, filters, order, n); },
      select() { return q; },
      async get() {
        const depth = colPath.split('/').length + 1;
        let docs = [...store.keys()]
          .filter((p) => p.startsWith(`${colPath}/`) && p.split('/').length === depth)
          .map(docSnap);
        for (const f of filters) {
          docs = docs.filter((d) => {
            const v = f.field === '__name__' ? d.id : d.data()[f.field];
            if (f.op === '==') return v === f.value;
            if (f.op === 'in') return f.value.includes(v);
            if (f.op === '>=') return v != null && v >= f.value;
            if (f.op === '<=') return v != null && v <= f.value;
            if (f.op === '<') return v != null && v < f.value;
            if (f.op === 'array-contains') return Array.isArray(v) && v.includes(f.value);
            throw new Error(`fake: unsupported op ${f.op}`);
          });
        }
        if (order) {
          const key = (d) => { const v = d.data()[order.field]; return v instanceof Date ? v.getTime() : v; };
          docs = docs.filter((d) => d.data()[order.field] !== undefined);
          docs.sort((a, b) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0) * (order.dir === 'desc' ? -1 : 1));
        }
        if (max != null) docs = docs.slice(0, max);
        return { docs, empty: docs.length === 0, size: docs.length };
      },
    };
    return q;
  }

  function collectionRef(path) {
    return {
      ...query(path),
      id: path.split('/').pop(),
      doc(id) { return docRef(`${path}/${id || crypto.randomBytes(10).toString('hex')}`); },
      async add(data) {
        const ref = docRef(`${path}/${crypto.randomBytes(10).toString('hex')}`);
        await ref.set(data);
        return ref;
      },
    };
  }

  const db = {
    doc: docRef,
    collection: collectionRef,
    // Every document in any collection with this name.
    // select() is a no-op; where() supports '==' (the sweep's query).
    collectionGroup(name, filters = []) {
      const q = {
        select() { return q; },
        where(field, op, value) {
          if (op !== '==') throw new Error(`fake: unsupported collectionGroup op ${op}`);
          return db.collectionGroup(name, [...filters, { field, value }]);
        },
        async get() {
          const docs = [...store.keys()]
            .filter((p) => { const s = p.split('/'); return s.length % 2 === 0 && s[s.length - 2] === name; })
            .map(docSnap)
            .filter((d) => filters.every((f) => d.data()[f.field] === f.value));
          return { docs, empty: docs.length === 0, size: docs.length };
        },
      };
      return q;
    },
    batch() {
      const ops = [];
      return {
        set(ref, data, opts) { ops.push(() => ref.set(data, opts)); },
        update(ref, data) { ops.push(() => ref.update(data)); },
        delete(ref) { ops.push(() => ref.delete()); },
        async commit() { for (const op of ops) await op(); },
      };
    },
    async getAll(...refs) { return Promise.all(refs.map((r) => r.get())); },
    async runTransaction(fn) {
      for (let attempt = 0; attempt < 5; attempt++) {
        const reads = new Map(); // path → version seen
        const ops = [];
        const result = await fn({
          get: async (ref) => {
            reads.set(ref.path, versions.get(ref.path) || 0);
            return ref.get();
          },
          set: (ref, data, opts) => { ops.push(() => ref.set(data, opts)); },
          update: (ref, data) => { ops.push(() => ref.update(data)); },
          delete: (ref) => { ops.push(() => ref.delete()); },
        });
        // Commit only if nothing read has changed since; otherwise run the
        // callback again, as Firestore does.
        const stale = [...reads].some(([path, v]) => (versions.get(path) || 0) !== v);
        if (stale) continue;
        for (const op of ops) await op();
        return result;
      }
      throw new Error('fake: transaction kept conflicting');
    },
    // Test helpers
    _store: store,
    _writes: writes,
    _get: (path) => (store.has(path) ? clone(store.get(path)) : undefined),
    _put: (path, data) => store.set(path, clone(data)),
    _list: (colPath) => {
      const depth = colPath.split('/').length + 1;
      return [...store.entries()]
        .filter(([p]) => p.startsWith(`${colPath}/`) && p.split('/').length === depth)
        .map(([p, d]) => ({ id: p.split('/').pop(), ...clone(d) }));
    },
  };
  return db;
}

/** tokens: { [idToken]: { uid, email } }, users: [{ uid, email }] */
function createFakeAuth({ tokens = {}, users = [] } = {}) {
  return {
    async verifyIdToken(t) {
      if (!tokens[t]) throw new Error('invalid token');
      return { ...tokens[t] };
    },
    async getUserByEmail(email) {
      const u = users.find((x) => x.email === email);
      if (!u) { const e = new Error('not found'); e.code = 'auth/user-not-found'; throw e; }
      return u;
    },
    async getUser(uid) {
      const u = users.find((x) => x.uid === uid);
      if (!u) throw new Error('not found');
      return u;
    },
  };
}

module.exports = { createFakeDb, createFakeAuth };
