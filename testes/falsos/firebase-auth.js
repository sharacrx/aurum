// login simulado: começa deslogado, a menos que localStorage tenha "teste-logado"
let user = null, ouvintes = [];
try { if (localStorage.getItem("teste-logado")) user = { uid: "u1", email: "shara@exemplo.com", displayName: "Shara", getIdToken: async () => "tk" }; } catch (e) {}
export const indexedDBLocalPersistence = {};
export function initializeAuth(){ return {}; }
export function onAuthStateChanged(a, cb){ ouvintes.push(cb); setTimeout(() => cb(user), 50); return () => {}; }
export class GoogleAuthProvider { static credential(t){ return { t }; } }
export async function signInWithCredential(a, c){ user = { uid: "u1", email: "shara@exemplo.com", displayName: "Shara", getIdToken: async () => "tk" }; localStorage.setItem("teste-logado","1"); ouvintes.forEach((f) => f(user)); return { user }; }
export async function signOut(){ user = null; localStorage.removeItem("teste-logado"); }
