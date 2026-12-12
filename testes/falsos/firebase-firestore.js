// Firestore simulado em memória (com cópia em localStorage para sobreviver a recarregar a página)
const KEY = "teste-firestore";
const store = (() => { try { return JSON.parse(localStorage.getItem(KEY) || "{}"); } catch (e) { return {}; } })();
const subs = [];
window.__fs = store;
function salva(){ localStorage.setItem(KEY, JSON.stringify(store)); subs.forEach((s) => s()); }
export function persistentLocalCache(){ return {}; }
export async function disableNetwork(){ globalThis.__redeFs = (globalThis.__redeFs || 0) + 1; }
export async function enableNetwork(){ globalThis.__redeFs = (globalThis.__redeFs || 0) + 1; }
export async function waitForPendingWrites(){ }
export async function getDocFromServer(r){ if (globalThis.__fsNega) { const e = new Error("negado"); e.code = "permission-denied"; throw e; } return foto(r.path); }
export function persistentSingleTabManager(){ return {}; }
export function initializeFirestore(){ return {}; }
let seq = 0;
export function doc(base, p){ if (base && base.__col) { const id = "auto" + (++seq) + Date.now().toString(36); return { path: base.path + "/" + id, id }; } return { path: p, id: p.split("/").pop() }; }
export function collection(fs, p){ return { path: p, __col: true }; }
const cl = (o) => JSON.parse(JSON.stringify(o));
export async function setDoc(r, d, op){ if (op && op.mergeFields) { const x = Object.assign({}, store[r.path] || {}); op.mergeFields.forEach((k) => { if (k in d) x[k] = cl(d[k]); }); store[r.path] = x; salva(); return; } if (op && op.merge) { store[r.path] = Object.assign({}, store[r.path] || {}, cl(d)); salva(); return; } if (Object.values(d).some((v) => v === undefined)) throw new Error("undefined"); store[r.path] = cl(d); salva(); }
export async function updateDoc(r, d){ if (!store[r.path]) { const e = new Error("not-found"); e.code = "not-found"; throw e; } store[r.path] = Object.assign({}, store[r.path], cl(d)); salva(); }
export async function deleteDoc(r){ delete store[r.path]; salva(); }
export async function addDoc(c, d){ const r = doc(c); await setDoc(r, d); return r; }
function foto(path){ const ex = path in store; return { id: path.split("/").pop(), exists: () => ex, data: () => ex ? cl(store[path]) : undefined, metadata: { fromCache: false } }; }
export function onSnapshot(r, a, b, c){
  const cb = typeof a === "function" ? a : b;
  const run = r.__col
    ? () => { const pre = r.path + "/"; const docs = Object.keys(store).filter((k) => k.startsWith(pre) && !k.slice(pre.length).includes("/")).map(foto); cb({ docs, size: docs.length, metadata: { fromCache: false } }); }
    : () => cb(foto(r.path));
  if (globalThis.__fsQuebra) { const e = typeof a === "function" ? b : c; setTimeout(() => e && e({ code: "unavailable" }), 0); globalThis.__fsQuebra--; return () => {}; }
  subs.push(run); setTimeout(run, 0);
  return () => { const i = subs.indexOf(run); if (i >= 0) subs.splice(i, 1); };
}
