// demoFirestore.js — an in-memory stand-in for the parts of Firestore this
// app uses, for the "Take the tour" preview. A visitor without an account
// gets a sample account to click around in: every read and write lands here,
// in this browser tab only (kept in sessionStorage, so a reload keeps their
// changes), and nothing is ever sent to the real database.
//
// The functions mirror firebase/firestore's names and arguments, so
// firestore.js can hand out either set depending on whether the preview is on.
// Values use the real Timestamp class, so .toDate() / .toMillis() work.
import { Timestamp } from 'firebase/firestore';

const SENTINEL = '__demoSentinel';
const DOC_ID = { __demoDocumentId: true };

let STORAGE_KEY = 'demo-firestore';
let docs = null;          // Map<path, data>
let seedFn = () => ({});
const listeners = new Set();
let notifyQueued = false;

// ---- setup -------------------------------------------------------------

/** Called once by the app's demo module: where to keep the data and how to fill it the first time. */
export function configureDemoStore({ storageKey, seed }) {
  STORAGE_KEY = storageKey;
  seedFn = seed;
  docs = null;
}

function store() {
  if (docs) return docs;
  docs = new Map();
  let raw = null;
  try { raw = window.sessionStorage.getItem(STORAGE_KEY); } catch {}
  if (raw) {
    try {
      for (const [path, data] of JSON.parse(raw, reviveValue)) docs.set(path, data);
      return docs;
    } catch { docs.clear(); }
  }
  const seeded = seedFn() || {};
  for (const [path, data] of Object.entries(seeded)) docs.set(trimPath(path), normalize(data));
  persist();
  return docs;
}

/** Forget every change and start again from the sample data (next read reseeds). */
export function resetDemoStore() {
  try { window.sessionStorage.removeItem(STORAGE_KEY); } catch {}
  docs = null;
}

// Saved straight away, not on a timer: some pages move on with a full page
// load right after a write, which would lose anything still waiting.
function persist() {
  try { window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify([...store()], replaceValue)); } catch {}
}

function replaceValue(key, value) {
  const raw = this[key];
  if (raw instanceof Timestamp) return { __ts: [raw.seconds, raw.nanoseconds] };
  return value;
}
function reviveValue(_key, value) {
  if (value && typeof value === 'object' && Array.isArray(value.__ts)) return new Timestamp(value.__ts[0], value.__ts[1]);
  return value;
}

// ---- references --------------------------------------------------------

const trimPath = p => String(p).split('/').filter(Boolean).join('/');
const DB = { type: 'firestore', __demo: true };

function joinSegments(base, segments) {
  return trimPath([base, ...segments.map(s => trimPath(s))].filter(Boolean).join('/'));
}

function makeDocRef(path) {
  const parts = path.split('/');
  if (parts.length % 2 !== 0) throw new Error(`Invalid document path: ${path}`);
  return {
    type: 'document',
    id: parts[parts.length - 1],
    path,
    firestore: DB,
    get parent() { return makeCollRef(parts.slice(0, -1).join('/')); },
    withConverter() { return this; },
  };
}

function makeCollRef(path) {
  const parts = path.split('/');
  if (parts.length % 2 !== 1) throw new Error(`Invalid collection path: ${path}`);
  return {
    type: 'collection',
    id: parts[parts.length - 1],
    path,
    firestore: DB,
    get parent() { return parts.length > 1 ? makeDocRef(parts.slice(0, -1).join('/')) : null; },
    _constraints: [],
    withConverter() { return this; },
  };
}

export function getFirestore() { return DB; }
export function initializeFirestore() { return DB; }
export function connectFirestoreEmulator() {}

export function doc(parent, ...segments) {
  if (parent?.type === 'collection') {
    const id = segments.length ? segments.join('/') : autoId();
    return makeDocRef(joinSegments(parent.path, [id]));
  }
  if (parent?.type === 'document') return makeDocRef(joinSegments(parent.path, segments));
  return makeDocRef(joinSegments('', segments));
}

export function collection(parent, ...segments) {
  if (parent?.type === 'document' || parent?.type === 'collection') return makeCollRef(joinSegments(parent.path, segments));
  return makeCollRef(joinSegments('', segments));
}

export function collectionGroup(_db, id) {
  return { type: 'query', group: id, path: null, firestore: DB, _constraints: [] };
}

export function autoId() {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let id = '';
  for (let i = 0; i < 20; i += 1) id += chars[Math.floor(Math.random() * chars.length)];
  return id;
}

// ---- queries -----------------------------------------------------------

export function query(base, ...constraints) {
  return {
    type: 'query',
    path: base.path,
    group: base.group || null,
    firestore: DB,
    _constraints: [...(base._constraints || []), ...constraints.flat().filter(Boolean)],
    withConverter() { return this; },
  };
}
export const where = (field, op, value) => ({ kind: 'where', field, op, value });
export const orderBy = (field, dir = 'asc') => ({ kind: 'orderBy', field, dir });
export const limit = n => ({ kind: 'limit', n });
export const limitToLast = n => ({ kind: 'limitToLast', n });
export const startAt = (...values) => ({ kind: 'startAt', values });
export const startAfter = (...values) => ({ kind: 'startAfter', values });
export const endAt = (...values) => ({ kind: 'endAt', values });
export const endBefore = (...values) => ({ kind: 'endBefore', values });
export const documentId = () => DOC_ID;
export function and(...filters) { return { kind: 'and', filters }; }
export function or(...filters) { return { kind: 'or', filters }; }

function fieldOf(path, data, field) {
  if (field === DOC_ID || field?.__demoDocumentId) return path.split('/').pop();
  if (field === '__name__') return path.split('/').pop();
  return String(field).split('.').reduce((v, k) => (v == null ? undefined : v[k]), data);
}

function typeRank(v) {
  if (v === null || v === undefined) return 0;
  if (typeof v === 'boolean') return 1;
  if (typeof v === 'number') return 2;
  if (v instanceof Timestamp) return 3;
  if (typeof v === 'string') return 4;
  if (Array.isArray(v)) return 6;
  return 7;
}

function compare(a, b) {
  const ra = typeRank(a), rb = typeRank(b);
  if (ra !== rb) return ra - rb;
  if (a instanceof Timestamp) return a.toMillis() - b.toMillis() || a.nanoseconds - b.nanoseconds;
  if (typeof a === 'string') return a < b ? -1 : a > b ? 1 : 0;
  if (typeof a === 'number' || typeof a === 'boolean') return Number(a) - Number(b);
  if (Array.isArray(a)) {
    for (let i = 0; i < Math.min(a.length, b.length); i += 1) {
      const c = compare(a[i], b[i]);
      if (c) return c;
    }
    return a.length - b.length;
  }
  return 0;
}

function equal(a, b) {
  if (a instanceof Timestamp || b instanceof Timestamp) return a instanceof Timestamp && b instanceof Timestamp && a.isEqual(b);
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => equal(x, b[i]));
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    const ka = Object.keys(a), kb = Object.keys(b);
    return ka.length === kb.length && ka.every(k => equal(a[k], b[k]));
  }
  return a === b;
}

function matches(path, data, c) {
  if (c.kind === 'and') return c.filters.every(f => matches(path, data, f));
  if (c.kind === 'or') return c.filters.some(f => matches(path, data, f));
  const v = fieldOf(path, data, c.field);
  const x = c.value;
  switch (c.op) {
    case '==': return equal(v, x);
    case '!=': return v !== undefined && !equal(v, x);
    case '<': return v !== undefined && typeRank(v) === typeRank(x) && compare(v, x) < 0;
    case '<=': return v !== undefined && typeRank(v) === typeRank(x) && compare(v, x) <= 0;
    case '>': return v !== undefined && typeRank(v) === typeRank(x) && compare(v, x) > 0;
    case '>=': return v !== undefined && typeRank(v) === typeRank(x) && compare(v, x) >= 0;
    case 'array-contains': return Array.isArray(v) && v.some(e => equal(e, x));
    case 'array-contains-any': return Array.isArray(v) && v.some(e => x.some(y => equal(e, y)));
    case 'in': return x.some(y => equal(v, y));
    case 'not-in': return v !== undefined && !x.some(y => equal(v, y));
    default: return true;
  }
}

function inCollection(path, q) {
  const parts = path.split('/');
  if (q.group) return parts.length >= 2 && parts[parts.length - 2] === q.group;
  const base = q.path.split('/');
  return parts.length === base.length + 1 && base.every((s, i) => s === parts[i]);
}

function runQuery(q) {
  const constraints = q._constraints || [];
  let rows = [];
  for (const [path, data] of store()) {
    if (!inCollection(path, q)) continue;
    if (!constraints.every(c => (c.kind === 'where' || c.kind === 'and' || c.kind === 'or') ? matches(path, data, c) : true)) continue;
    rows.push({ path, data });
  }
  const orders = constraints.filter(c => c.kind === 'orderBy');
  // Firestore leaves out documents that don't have an ordered-by field.
  rows = rows.filter(r => orders.every(o => fieldOf(r.path, r.data, o.field) !== undefined));
  rows.sort((a, b) => {
    for (const o of orders) {
      const c = compare(fieldOf(a.path, a.data, o.field), fieldOf(b.path, b.data, o.field));
      if (c) return o.dir === 'desc' ? -c : c;
    }
    return a.path < b.path ? -1 : a.path > b.path ? 1 : 0;
  });
  const cursorCompare = (r, values) => {
    for (let i = 0; i < values.length && i < orders.length; i += 1) {
      const c = compare(fieldOf(r.path, r.data, orders[i].field), values[i]);
      if (c) return orders[i].dir === 'desc' ? -c : c;
    }
    return 0;
  };
  for (const c of constraints) {
    const values = (c.values || []).map(v => (v && v.type === 'document-snapshot' ? fieldsFromSnap(v, orders) : v));
    const vals = Array.isArray(values[0]) && c.values?.[0]?.type === 'document-snapshot' ? values[0] : values;
    if (c.kind === 'startAt') rows = rows.filter(r => cursorCompare(r, vals) >= 0);
    if (c.kind === 'startAfter') rows = rows.filter(r => cursorCompare(r, vals) > 0);
    if (c.kind === 'endAt') rows = rows.filter(r => cursorCompare(r, vals) <= 0);
    if (c.kind === 'endBefore') rows = rows.filter(r => cursorCompare(r, vals) < 0);
  }
  const lim = constraints.filter(c => c.kind === 'limit').pop();
  const limLast = constraints.filter(c => c.kind === 'limitToLast').pop();
  if (lim) rows = rows.slice(0, lim.n);
  if (limLast) rows = rows.slice(Math.max(0, rows.length - limLast.n));
  return rows;
}

function fieldsFromSnap(snap, orders) {
  return orders.map(o => (o.field === DOC_ID || o.field === '__name__' ? snap.id : snap.get(o.field)));
}

// ---- snapshots ---------------------------------------------------------

function docSnap(path) {
  const data = store().get(path);
  const ref = makeDocRef(path);
  return {
    type: 'document-snapshot',
    id: ref.id,
    ref,
    metadata: { hasPendingWrites: false, fromCache: false },
    exists: () => data !== undefined,
    data: () => (data === undefined ? undefined : clone(data)),
    get: field => clone(fieldOf(path, data || {}, field)),
  };
}

function querySnap(q) {
  const rows = runQuery(q);
  const list = rows.map(r => docSnap(r.path));
  return {
    type: 'query-snapshot',
    docs: list,
    size: list.length,
    empty: list.length === 0,
    metadata: { hasPendingWrites: false, fromCache: false },
    query: q,
    forEach: fn => list.forEach(fn),
    docChanges: () => list.map((d, i) => ({ type: 'added', doc: d, oldIndex: -1, newIndex: i })),
  };
}

const later = fn => new Promise((resolve, reject) => setTimeout(() => { try { resolve(fn()); } catch (e) { reject(e); } }, 0));

export function getDoc(ref) { return later(() => docSnap(ref.path)); }
export const getDocFromServer = getDoc;
export const getDocFromCache = getDoc;
export function getDocs(q) { return later(() => querySnap(q)); }
export const getDocsFromServer = getDocs;
export function getCountFromServer(q) {
  return later(() => { const n = runQuery(q).length; return { data: () => ({ count: n }) }; });
}

export function onSnapshot(ref, ...args) {
  const fns = args.filter(a => typeof a === 'function' || (a && typeof a === 'object' && (a.next || a.error)));
  const observer = typeof fns[0] === 'function' ? { next: fns[0], error: fns[1] } : (fns[0] || {});
  const read = () => (ref.type === 'document' ? docSnap(ref.path) : querySnap(ref));
  const entry = {
    fire() {
      try { observer.next?.(read()); } catch (e) { console.error('[demo]', e); }
    },
  };
  listeners.add(entry);
  setTimeout(() => { if (listeners.has(entry)) entry.fire(); }, 0);
  return () => listeners.delete(entry);
}

function notify() {
  persist();
  if (notifyQueued) return;
  notifyQueued = true;
  setTimeout(() => {
    notifyQueued = false;
    for (const l of [...listeners]) if (listeners.has(l)) l.fire();
  }, 0);
}

// ---- values ------------------------------------------------------------

const sentinel = (type, extra) => ({ [SENTINEL]: type, ...extra });
export const serverTimestamp = () => sentinel('serverTimestamp');
export const increment = n => sentinel('increment', { n });
export const arrayUnion = (...items) => sentinel('arrayUnion', { items });
export const arrayRemove = (...items) => sentinel('arrayRemove', { items });
export const deleteField = () => sentinel('deleteField');
export { Timestamp };

function clone(v) {
  if (v instanceof Timestamp) return v;
  if (v instanceof Date) return Timestamp.fromDate(v);
  if (Array.isArray(v)) return v.map(clone);
  if (v && typeof v === 'object') {
    const out = {};
    for (const [k, x] of Object.entries(v)) out[k] = clone(x);
    return out;
  }
  return v;
}

/** Firestore drops undefined fields (with ignoreUndefinedProperties) and stores Dates as Timestamps. */
function normalize(v) {
  if (v === undefined) return undefined;
  if (v instanceof Timestamp) return v;
  if (v instanceof Date) return Timestamp.fromDate(v);
  if (Array.isArray(v)) return v.map(normalize).filter(x => x !== undefined);
  if (v && typeof v === 'object' && !v[SENTINEL]) {
    const out = {};
    for (const [k, x] of Object.entries(v)) {
      const n = normalize(x);
      if (n !== undefined) out[k] = n;
    }
    return out;
  }
  return v;
}

function applyTransform(current, value) {
  if (!value || typeof value !== 'object' || !value[SENTINEL]) return { value: normalize(value) };
  switch (value[SENTINEL]) {
    case 'serverTimestamp': return { value: Timestamp.now() };
    case 'increment': return { value: (typeof current === 'number' ? current : 0) + value.n };
    case 'arrayUnion': {
      const arr = Array.isArray(current) ? [...current] : [];
      for (const it of value.items) if (!arr.some(e => equal(e, it))) arr.push(normalize(it));
      return { value: arr };
    }
    case 'arrayRemove': {
      const arr = Array.isArray(current) ? current : [];
      return { value: arr.filter(e => !value.items.some(it => equal(e, it))) };
    }
    case 'deleteField': return { remove: true };
    default: return { value: undefined };
  }
}

const isPlainObject = v => v && typeof v === 'object' && !Array.isArray(v) && !(v instanceof Timestamp) && !(v instanceof Date) && !v[SENTINEL];

// set(): the whole document, or with merge a deep merge of maps.
function mergeInto(target, patch, deep) {
  const out = { ...target };
  for (const [k, raw] of Object.entries(patch)) {
    if (raw === undefined) continue;
    if (deep && isPlainObject(raw) && isPlainObject(out[k])) {
      out[k] = mergeInto(out[k], raw, true);
      continue;
    }
    if (deep && isPlainObject(raw)) {
      out[k] = mergeInto({}, raw, true);
      continue;
    }
    const r = applyTransform(out[k], raw);
    if (r.remove) delete out[k];
    else if (r.value !== undefined) out[k] = r.value;
  }
  return out;
}

// update(): keys are field paths ("a.b.c").
function updateInto(target, patch) {
  const out = clone(target);
  for (const [key, raw] of Object.entries(patch)) {
    if (raw === undefined) continue;
    const parts = key.split('.');
    let node = out;
    for (const p of parts.slice(0, -1)) {
      if (!isPlainObject(node[p])) node[p] = {};
      node = node[p];
    }
    const last = parts[parts.length - 1];
    const r = applyTransform(node[last], raw);
    if (r.remove) delete node[last];
    else if (r.value !== undefined) node[last] = r.value;
  }
  return out;
}

function writeSet(path, data, options) {
  const current = store().get(path);
  const merge = options?.merge || options?.mergeFields;
  const next = merge && current ? mergeInto(current, data, true) : mergeInto({}, data, true);
  store().set(path, next);
}

function writeUpdate(path, data) {
  const current = store().get(path);
  if (current === undefined) {
    const err = new Error(`No document to update: ${path}`);
    err.code = 'not-found';
    throw err;
  }
  store().set(path, updateInto(current, data));
}

function writeDelete(path) {
  store().delete(path);
}

export function setDoc(ref, data, options) { return later(() => { writeSet(ref.path, data, options); notify(); }); }
export function updateDoc(ref, data, ...rest) {
  const patch = typeof data === 'string' ? pairsToObject([data, ...rest]) : data;
  return later(() => { writeUpdate(ref.path, patch); notify(); });
}
export function deleteDoc(ref) { return later(() => { writeDelete(ref.path); notify(); }); }
export function addDoc(collRef, data) {
  const ref = doc(collRef);
  return later(() => { writeSet(ref.path, data); notify(); return ref; });
}

function pairsToObject(list) {
  const out = {};
  for (let i = 0; i < list.length; i += 2) out[list[i]] = list[i + 1];
  return out;
}

export function writeBatch() {
  const ops = [];
  const batch = {
    set(ref, data, options) { ops.push(() => writeSet(ref.path, data, options)); return batch; },
    update(ref, data, ...rest) {
      const patch = typeof data === 'string' ? pairsToObject([data, ...rest]) : data;
      ops.push(() => writeUpdate(ref.path, patch));
      return batch;
    },
    delete(ref) { ops.push(() => writeDelete(ref.path)); return batch; },
    commit() { return later(() => { ops.forEach(op => op()); notify(); }); },
  };
  return batch;
}

export async function runTransaction(_db, fn) {
  const ops = [];
  const tx = {
    get: async ref => (ref.type === 'document' ? docSnap(ref.path) : querySnap(ref)),
    set(ref, data, options) { ops.push(() => writeSet(ref.path, data, options)); return tx; },
    update(ref, data, ...rest) {
      const patch = typeof data === 'string' ? pairsToObject([data, ...rest]) : data;
      ops.push(() => writeUpdate(ref.path, patch));
      return tx;
    },
    delete(ref) { ops.push(() => writeDelete(ref.path)); return tx; },
  };
  const result = await fn(tx);
  await later(() => { ops.forEach(op => op()); notify(); });
  return result;
}

export function enableIndexedDbPersistence() { return Promise.resolve(); }
export function enableMultiTabIndexedDbPersistence() { return Promise.resolve(); }
