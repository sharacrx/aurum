/* Aurum · camada de plataforma do app instalado (Windows com Tauri, Android com Capacitor).
 * O código do app (web/js) foi escrito para o banco e os conectores do Claude: claude.use("db"),
 * claude.use("mcp") e claude.use("downloads"). Aqui criamos um objeto "claude" equivalente que usa:
 *  - Firebase (login com Google + Firestore com cópia local, funciona sem internet);
 *  - as APIs do ClickUp e do Trello com as chaves pessoais guardadas só neste aparelho;
 *  - notificações agendadas no próprio aparelho, atualização automática e salvar arquivos.
 */
import CFG from "./_config.gerado.json";
import { initializeApp } from "firebase/app";
import {
  initializeFirestore, persistentLocalCache, persistentSingleTabManager,
  doc, collection, setDoc, updateDoc, deleteDoc, addDoc, onSnapshot,
  disableNetwork, enableNetwork, waitForPendingWrites, getDocFromServer
} from "firebase/firestore";
import {
  initializeAuth, indexedDBLocalPersistence, onAuthStateChanged,
  signInWithCredential, GoogleAuthProvider, signOut
} from "firebase/auth";
import { Capacitor, CapacitorHttp } from "@capacitor/core";

const TAURI = typeof window !== "undefined" && !!window.__TAURI_INTERNALS__;
const CAP = Capacitor.isNativePlatform();
const TESTE = !!(typeof window !== "undefined" && window.AURUM_TESTE);
window.AURUM_NATIVO = true;
window.AURUM_PLATAFORMA = TAURI ? "windows" : CAP ? "android" : "web";

/* ---------- utilidades ---------- */
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
function limpa(v) {
  // o Firestore não aceita "undefined": removemos esses campos (o banco do Claude ignorava)
  if (Array.isArray(v)) return v.map(limpa);
  if (v && typeof v === "object" && !(v instanceof Date)) {
    const o = {};
    for (const k of Object.keys(v)) if (v[k] !== undefined) o[k] = limpa(v[k]);
    return o;
  }
  return v;
}
function erro(code, message) { const e = new Error(message || code); e.code = code; return e; }

/* ---------- HTTP nativo (sem bloqueio de CORS) ---------- */
async function http(url, { method = "GET", headers = {}, body } = {}) {
  if (TAURI) {
    const { fetch: tfetch } = await import("@tauri-apps/plugin-http");
    const r = await tfetch(url, { method, headers, body });
    const txt = await r.text();
    return { status: r.status, json: txt ? JSON.parse(txt) : null };
  }
  if (CAP) {
    const r = await CapacitorHttp.request({ url, method, headers, data: body ? JSON.parse(body) : undefined });
    return { status: r.status, json: typeof r.data === "string" && r.data ? JSON.parse(r.data) : r.data };
  }
  const r = await fetch(url, { method, headers, body });
  const txt = await r.text();
  return { status: r.status, json: txt ? JSON.parse(txt) : null };
}
async function httpForm(url, campos) {
  const body = Object.keys(campos).map((k) => encodeURIComponent(k) + "=" + encodeURIComponent(campos[k])).join("&");
  if (TAURI) {
    const { fetch: tfetch } = await import("@tauri-apps/plugin-http");
    const r = await tfetch(url, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body });
    return { status: r.status, json: await r.json() };
  }
  const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body });
  return { status: r.status, json: await r.json() };
}

/* ---------- Firebase ---------- */
let app, fs, auth, usuario = null;
/* No Android, o Capacitor estava configurado para trocar o fetch e o XMLHttpRequest do navegador
   pela versão nativa dele (CapacitorHttp enabled). Essa troca não aguenta a conexão contínua
   que o Firestore mantém aberta com o servidor: as leituras e gravações ficavam presas na cópia
   do celular ("Não consegui falar com o servidor"). Aqui as originais voltam ao lugar antes do
   Firestore começar. As chamadas ao ClickUp/Trello/atualizações usam CapacitorHttp.request
   diretamente, então continuam sem bloqueio de CORS. (O APK novo já vem com a troca desligada.) */
function desfazTrocaHttp(w) {
  try {
    const xo = w.CapacitorWebXMLHttpRequest;
    if (typeof w.CapacitorWebFetch === "function" && w.fetch !== w.CapacitorWebFetch) w.fetch = w.CapacitorWebFetch;
    if (xo && xo.prototype) {
      ["abort", "open", "send", "setRequestHeader", "getAllResponseHeaders", "getResponseHeader"].forEach((k) => {
        if (typeof xo[k] === "function" && xo.prototype[k] !== xo[k]) xo.prototype[k] = xo[k];
      });
    }
    return true;
  } catch (e) { return false; }
}
if (CAP) desfazTrocaHttp(window);
window.__desfazTrocaHttp = desfazTrocaHttp;

function iniciaFirebase() {
  if (app) return;
  app = initializeApp(CFG.firebase);
  fs = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentSingleTabManager() }) });
  auth = initializeAuth(app, { persistence: indexedDBLocalPersistence });
}

/* login com Google: no Android pelo login nativo do aparelho; no Windows pelo navegador do sistema */
async function entrarGoogle() {
  if (TESTE) return signInWithCredential(auth, GoogleAuthProvider.credential("token-de-teste"));
  if (CAP) {
    const { FirebaseAuthentication } = await import("@capacitor-firebase/authentication");
    const r = await FirebaseAuthentication.signInWithGoogle();
    const idToken = r && r.credential && r.credential.idToken;
    if (!idToken) throw erro("sem_token", "O Google não devolveu a confirmação do login.");
    return signInWithCredential(auth, GoogleAuthProvider.credential(idToken));
  }
  if (TAURI) return entrarGoogleDesktop();
  throw erro("sem_suporte", "O login com Google funciona no app instalado.");
}
function b64url(buf) { return btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); }
async function entrarGoogleDesktop() {
  const { start, cancel, onUrl } = await import("@fabianlars/tauri-plugin-oauth");
  const { openUrl } = await import("@tauri-apps/plugin-opener");
  const g = CFG.googleDesktop || {};
  if (!g.clientId) throw erro("sem_config", "Falta configurar o login do Google para o computador.");
  const verificador = b64url(crypto.getRandomValues(new Uint8Array(48)));
  const desafio = b64url(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verificador)));
  const estado = b64url(crypto.getRandomValues(new Uint8Array(16)));
  const porta = await start({ response: PAGINA_OK });
  const volta = "http://127.0.0.1:" + porta;
  try {
    const codigo = await new Promise(async (ok, falha) => {
      const tempo = setTimeout(() => falha(erro("tempo", "O login demorou demais. Tente de novo.")), 5 * 60 * 1000);
      const parar = await onUrl((url) => {
        try {
          const u = new URL(url);
          if (u.searchParams.get("state") !== estado) return;
          clearTimeout(tempo); parar();
          const c = u.searchParams.get("code");
          c ? ok(c) : falha(erro("cancelado", "Login cancelado."));
        } catch (e) { /* ignora endereços estranhos */ }
      });
      const q = new URLSearchParams({
        client_id: g.clientId, redirect_uri: volta, response_type: "code", scope: "openid email profile",
        code_challenge: desafio, code_challenge_method: "S256", state: estado, prompt: "select_account"
      });
      await openUrl("https://accounts.google.com/o/oauth2/v2/auth?" + q.toString());
    });
    const t = await httpForm("https://oauth2.googleapis.com/token", {
      code: codigo, client_id: g.clientId, client_secret: g.clientSecret || "", redirect_uri: volta,
      grant_type: "authorization_code", code_verifier: verificador
    });
    if (!t.json || !t.json.id_token) throw erro("token", "O Google não confirmou o login.");
    return signInWithCredential(auth, GoogleAuthProvider.credential(t.json.id_token));
  } finally { try { await cancel(porta); } catch (e) { /* já parou */ } }
}
const PAGINA_OK = '<!doctype html><meta charset="utf-8"><title>Aurum</title><body style="font-family:sans-serif;background:#fbf1e8;color:#2f2c2a;display:grid;place-items:center;height:100vh;margin:0"><div style="text-align:center"><div style="font-size:48px">⭐</div><h1>Pronto!</h1><p>Você entrou no Aurum. Pode fechar esta aba e voltar para o app.</p></div>';

async function sair() {
  if (CAP) { try { const { FirebaseAuthentication } = await import("@capacitor-firebase/authentication"); await FirebaseAuthentication.signOut(); } catch (e) { } }
  await signOut(auth);
  location.reload();
}

/* ---------- tela de login ---------- */
function telaLogin() {
  return new Promise((ok) => {
    let t = document.getElementById("aurumLogin");
    if (!t) {
      t = document.createElement("div");
      t.id = "aurumLogin";
      t.innerHTML = '<div class="lgc"><svg viewBox="0 0 40 40" aria-hidden="true"><polygon points="20,6 25.6,13.3 34.3,16.4 29,23.9 28.8,33.1 20,30.5 11.2,33.1 11,23.9 5.7,16.4 14.4,13.3" fill="#f6c945" stroke="#f6c945" stroke-width="4.5" stroke-linejoin="round"/></svg><h1>Aurum</h1><p>Entre com sua conta Google para ver seus dados neste aparelho. Eles ficam sincronizados entre o computador e o celular.</p><button type="button" id="lgBtn">Entrar com Google</button><p class="lgm" id="lgMsg" role="status" aria-live="polite"></p></div>';
      document.body.appendChild(t);
    }
    t.hidden = false;
    const b = document.getElementById("lgBtn"), m = document.getElementById("lgMsg");
    b.onclick = async () => {
      b.disabled = true; m.textContent = TAURI ? "Abrindo o navegador para você entrar…" : "Abrindo o login do Google…";
      try { await entrarGoogle(); m.textContent = "Entrando…"; ok(); }
      catch (e) { m.textContent = (e && e.message) || "Não foi possível entrar. Tente de novo."; b.disabled = false; }
    };
  });
}
function escondeLogin() { const t = document.getElementById("aurumLogin"); if (t) t.hidden = true; }

/* ---------- banco: mesma "cara" do banco do Claude ---------- */
function base() { return "users/" + usuario.uid; }
/* escrita: sem internet o Firestore grava na cópia local e só confirma quando a conexão volta;
   o app não fica esperando: segue em frente e o indicador de sincronização mostra o que falta */
function escrita(p) {
  p.catch((e) => { try { window.aviso && window.aviso("Não foi possível salvar no servidor (" + (e && e.code || "erro") + ")."); } catch (x) { } });
  return navigator.onLine ? Promise.race([p, espera(4000)]) : Promise.resolve();
}
/* ouvintes que se recuperam sozinhos: no Firestore, um ouvinte que dá erro (login vencido,
   servidor recusou, rede caiu de um jeito estranho) para de vez e nunca mais avisa nada.
   Aqui ele é religado com espera crescente, e o "sincronizar" religa todos na hora. */
const estadoSinc = { servidorEm: 0, erro: null };
const ouvintes = new Set();
function ouvir(r, sigDe, cb, falha) {
  let ult = null, parar = null, vivo = true, tent = 0;
  const liga = () => {
    parar = onSnapshot(r, { includeMetadataChanges: true }, (s) => {
      tent = 0;
      if (s.metadata && !s.metadata.fromCache) { estadoSinc.servidorEm = Date.now(); estadoSinc.erro = null; }
      const sig = sigDe(s); if (sig === ult) return; ult = sig; cb(s);
    }, (e) => {
      estadoSinc.erro = (e && e.code) || "erro"; parar = null;
      try { console.warn("Aurum: leitura parou (" + estadoSinc.erro + "), religando"); } catch (x) { }
      if (falha) try { falha(e); } catch (x) { }
      if (vivo) setTimeout(() => { if (vivo && !parar) liga(); }, Math.min(60000, 2000 * Math.pow(2, tent++)));
    });
  };
  const o = { religa: () => { if (!vivo) return; if (parar) parar(); parar = null; tent = 0; liga(); } };
  ouvintes.add(o); liga();
  return () => { vivo = false; ouvintes.delete(o); if (parar) parar(); parar = null; };
}
function fotoDoc(s) { return { id: s.id, exists: s.exists(), data: () => s.data(), metadata: s.metadata }; }
function refDoc(caminho) {
  const r = doc(fs, base() + "/" + caminho);
  return {
    id: r.id,
    /* {merge:true} junta com o que já existe (antes era ignorado e o documento inteiro era trocado) */
    set: (d, op) => escrita(op && op.mergeFields ? setDoc(r, limpa(d), { mergeFields: op.mergeFields }) : op && op.merge ? setDoc(r, limpa(d), { merge: true }) : setDoc(r, limpa(d))),
    update: (d) => escrita(updateDoc(r, limpa(d))),
    delete: () => escrita(deleteDoc(r)),
    onSnapshot: (cb, falha) => ouvir(r, (s) => JSON.stringify([s.exists(), s.data()]), (s) => cb(fotoDoc(s)), falha)
  };
}
function refCol(caminho) {
  const r = collection(fs, base() + "/" + caminho);
  return {
    add: (d) => { const novo = doc(r); return escrita(setDoc(novo, limpa(d))).then(() => ({ id: novo.id })); },
    doc: (id) => refDoc(caminho + "/" + id),
    /* a confirmação do servidor chega como uma segunda leitura igual à primeira: ignorar evita redesenhar a tela
       no meio de um toque (era o que fazia alguns botões precisarem de dois toques) */
    onSnapshot: (cb, falha) => ouvir(r, (s) => JSON.stringify(s.docs.map((d) => [d.id, d.data()])), (s) => cb({ docs: s.docs.map(fotoDoc), size: s.size, metadata: s.metadata }), falha)
  };
}
const DB = { doc: refDoc, collection: refCol };

let dbPronto = null;
function usaDb() {
  if (dbPronto) return dbPronto;
  dbPronto = new Promise((ok) => {
    iniciaFirebase();
    let primeiro = true;
    onAuthStateChanged(auth, async (u) => {
      if (u) { usuario = u; escondeLogin(); if (primeiro) { primeiro = false; ok(DB); } return; }
      if (!primeiro) { location.reload(); return; }
      try { if (window.fechaSplash) window.fechaSplash(); } catch (e) { }
      await telaLogin();
    });
  });
  return dbPronto;
}

/* ---------- ClickUp e Trello direto, com as chaves deste aparelho ---------- */
const CHAVES = "aurum-chaves";
function chaves() { try { return JSON.parse(localStorage.getItem(CHAVES) || "{}"); } catch (e) { return {}; } }
function salvaChaves(c) { localStorage.setItem(CHAVES, JSON.stringify(c)); }
function erroHttp(r, servico) {
  if (r.status === 401 || r.status === 403) return erro("needs_reauth", servico + " recusou a chave. Confira ou gere outra.");
  if (r.status === 429) return erro("rate_limited", servico + " pediu uma pausa. Tentando de novo em instantes.");
  if (r.status === 404) return erro("not_found", servico + ": não encontrei esse quadro ou espaço.");
  return erro("upstream_error", servico + " respondeu com erro " + r.status + ".");
}
async function pede(url, opts, servico) {
  let r;
  try { r = await http(url, opts); } catch (e) { throw erro("server_unavailable", "Sem conexão com o " + servico + "."); }
  if (r.status < 200 || r.status >= 300) throw erroHttp(r, servico);
  return r.json;
}
let cuUsuario = null;
async function clickup(input) {
  const tk = (chaves().clickup || {}).token;
  if (!tk) throw erro("sem_chave", "Cole a chave pessoal do ClickUp em Configurações → Integrações.");
  const H = { headers: { Authorization: tk } }, B = "https://api.clickup.com/api/v2";
  if (!cuUsuario || cuUsuario.tk !== tk) { const u = await pede(B + "/user", H, "ClickUp"); cuUsuario = { tk, id: u.user.id }; }
  const times = (await pede(B + "/team", H, "ClickUp")).teams || [];
  const pag = Number(input && input.page) || 0;
  let tarefas = [], mais = false;
  for (const t of times) {
    const q = new URLSearchParams({ page: String(pag), include_closed: "false", subtasks: "true", order_by: "due_date", reverse: "true" });
    q.append("assignees[]", String(cuUsuario.id));
    const r = await pede(B + "/team/" + t.id + "/task?" + q.toString(), H, "ClickUp");
    tarefas = tarefas.concat(r.tasks || []);
    if (r.last_page === false) mais = true;
  }
  return { payload: { tasks: tarefas, has_more: mais, next_page: mais ? pag + 1 : null } };
}
function contaTrello(nome) {
  const L = chaves().trello || [];
  return L.filter((c) => c.nome === nome)[0] || (nome ? null : L[0]) || null;
}
async function trello(tool, input) {
  const conta = contaTrello(input && input.conta);
  if (!conta) throw erro("sem_chave", "Adicione a conta do Trello" + (input && input.conta ? " “" + input.conta + "”" : "") + " em Configurações → Integrações.");
  const k = "key=" + encodeURIComponent(conta.key) + "&token=" + encodeURIComponent(conta.token), B = "https://api.trello.com/1";
  if (tool === "trelloReadBoard") {
    const L = await pede(B + "/members/me/boards?filter=open&fields=name,url&" + k, {}, "Trello");
    return { payload: { boards: L.map((b) => ({ id: b.id, name: b.name, url: b.url })) } };
  }
  const id = String(input.boardIdOrUrl || "").split("/").pop();
  const L = await pede(B + "/boards/" + encodeURIComponent(id) + "/lists?filter=open&cards=open&card_fields=name,due,dueComplete,labels,shortUrl,url&" + k, {}, "Trello");
  return { payload: { lists: L.map((l) => ({ name: l.name, cards: (l.cards || []).map((c) => ({ id: c.id, name: c.name, due: c.due ? { date: c.due, complete: !!c.dueComplete } : null, labels: c.labels || [], shortUrl: c.shortUrl, url: c.url })) })) } };
}
async function chamaFerramenta(servidor, tool, input) {
  if (servidor === "ClickUp") return clickup(input || {});
  if (servidor === "Trello") return trello(tool, input || {});
  throw erro("server_not_connected", "Integração desconhecida.");
}
function chaveCache(s, t, i) { return "aurum-cache:" + s + ":" + t + ":" + JSON.stringify(i || {}); }
const MCP = {
  callTool(servidor, tool, input) {
    return chamaFerramenta(servidor, tool, input).then((r) => {
      const at = Date.now(); r.cache = { storedAt: at };
      try { localStorage.setItem(chaveCache(servidor, tool, input), JSON.stringify({ at, payload: r.payload })); } catch (e) { }
      return r;
    });
  },
  /* lê agora, repete a cada X minutos e, enquanto isso, mostra a última leitura guardada (funciona sem internet) */
  watchTool(servidor, tool, input, cb, opts) {
    let vivo = true;
    try {
      const c = JSON.parse(localStorage.getItem(chaveCache(servidor, tool, input)) || "null");
      if (c) setTimeout(() => vivo && cb({ type: "data", result: { payload: c.payload, cache: { storedAt: c.at } } }), 0);
    } catch (e) { }
    let ultSig = null;
    const roda = () => MCP.callTool(servidor, tool, input).then((r) => {
      if (!vivo) return;
      const sig = JSON.stringify(r.payload);
      if (sig === ultSig) { try { window.AurumLidoAgora && window.AurumLidoAgora(servidor); } catch (e) { } return; } // nada mudou: só atualiza o "atualizado há"
      ultSig = sig; cb({ type: "data", result: r });
    }).catch((e) => vivo && cb({ type: "error", error: e }));
    roda();
    const iv = setInterval(roda, (opts && opts.refetchInterval) || 300000);
    const on = () => roda(); window.addEventListener("online", on);
    return () => { vivo = false; clearInterval(iv); window.removeEventListener("online", on); };
  },
  listTools() { return Promise.resolve({ servers: [] }); }
};

/* ---------- salvar arquivos (CSV e backup) ---------- */
const DOWNLOADS = {
  async save({ filename, data }) {
    if (TAURI) {
      const { save } = await import("@tauri-apps/plugin-dialog");
      const { writeTextFile } = await import("@tauri-apps/plugin-fs");
      const p = await save({ defaultPath: filename });
      if (!p) throw erro("declined");
      await writeTextFile(p, data);
      return;
    }
    if (CAP) {
      const { Filesystem, Directory, Encoding } = await import("@capacitor/filesystem");
      const { Share } = await import("@capacitor/share");
      const w = await Filesystem.writeFile({ path: filename, data, directory: Directory.Cache, encoding: Encoding.UTF8 });
      await Share.share({ title: filename, files: [w.uri], dialogTitle: "Salvar ou enviar " + filename });
      return;
    }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([data], { type: "text/plain;charset=utf-8" }));
    a.download = filename; a.click();
  }
};

/* ---------- notificações agendadas no aparelho ---------- */
const ENVIADAS = "aurum-notif-enviadas", AGENDA = "aurum-notif-agenda";
async function permissaoNotif() {
  if (CAP) {
    const { LocalNotifications } = await import("@capacitor/local-notifications");
    let p = await LocalNotifications.checkPermissions();
    if (p.display !== "granted") p = await LocalNotifications.requestPermissions();
    return p.display === "granted";
  }
  if (TAURI) {
    const n = await import("@tauri-apps/plugin-notification");
    if (await n.isPermissionGranted()) return true;
    return (await n.requestPermission()) === "granted";
  }
  return false;
}
/* canais do Android: prazos (resumo e atrasos) e novidades (com som e aviso na tela) */
let canaisProntos = false;
async function canais() {
  if (!CAP || canaisProntos) return;
  const { LocalNotifications } = await import("@capacitor/local-notifications");
  await LocalNotifications.createChannel({ id: "prazos", name: "Prazos e atrasos", description: "Boletos e entregas perto do prazo ou atrasados", importance: 4, vibration: true });
  await LocalNotifications.createChannel({ id: "novidades", name: "Novas demandas", description: "Demandas que acabaram de chegar", importance: 5, vibration: true, visibility: 1 });
  canaisProntos = true;
}
/* lista = [{id, quando: ms, titulo, corpo, canal}] para os próximos dias */
async function agendar(lista) {
  localStorage.setItem(AGENDA, JSON.stringify(lista || []));
  if (CAP) {
    const { LocalNotifications } = await import("@capacitor/local-notifications");
    if (!(await permissaoNotif())) return { ok: false, motivo: "sem_permissao" };
    await canais();
    const pend = await LocalNotifications.getPending();
    const nossas = (pend.notifications || []).filter((n) => n.id >= 7000 && n.id < 7500).map((n) => ({ id: n.id }));
    if (nossas.length) await LocalNotifications.cancel({ notifications: nossas });
    const agora = Date.now();
    const futuras = (lista || []).filter((x) => x.quando > agora).sort((a, b) => a.quando - b.quando).slice(0, 200);
    if (futuras.length) await LocalNotifications.schedule({
      notifications: futuras.map((x, i) => ({ id: 7000 + i, title: x.titulo, body: x.corpo, channelId: x.canal || "prazos", schedule: { at: new Date(x.quando), allowWhileIdle: true }, smallIcon: "ic_stat_aurum", iconColor: "#42373e" }))
    });
    return { ok: true, n: futuras.length };
  }
  if (TAURI) { await permissaoNotif(); verificaDesktop(); return { ok: true }; }
  return { ok: false, motivo: "web" };
}
/* notificação na hora (novas demandas), com som */
let seqAgora = 0;
async function notificarAgora({ titulo, corpo }) {
  if (CAP) {
    const { LocalNotifications } = await import("@capacitor/local-notifications");
    if (!(await permissaoNotif())) return false;
    await canais();
    await LocalNotifications.schedule({ notifications: [{ id: 8000 + (seqAgora++ % 400), title: titulo, body: corpo, channelId: "novidades", smallIcon: "ic_stat_aurum", iconColor: "#42373e" }] });
    return true;
  }
  if (TAURI) {
    if (!(await permissaoNotif())) return false;
    const n = await import("@tauri-apps/plugin-notification");
    n.sendNotification({ title: titulo, body: corpo }); // o Windows toca o som padrão de notificação
    return true;
  }
  return false;
}
/* no computador o app fica aberto perto do relógio (bandeja) e confere a agenda a cada 30 s */
let conferindo = false;
async function verificaDesktop() {
  if (!TAURI || conferindo) return; /* duas conferidas ao mesmo tempo mandariam o mesmo aviso em dobro */
  conferindo = true;
  try { await confereAgenda(); } finally { conferindo = false; }
}
async function confereAgenda() {
  let lista = [], env = {};
  try { lista = JSON.parse(localStorage.getItem(AGENDA) || "[]"); env = JSON.parse(localStorage.getItem(ENVIADAS) || "{}"); } catch (e) { }
  const agora = Date.now();
  for (const x of lista) {
    if (x.quando <= agora && agora - x.quando < 12 * 3600 * 1000 && !env[x.id]) {
      const n = await import("@tauri-apps/plugin-notification");
      n.sendNotification({ title: x.titulo, body: x.corpo });
      env[x.id] = agora;
    }
  }
  for (const k of Object.keys(env)) if (agora - env[k] > 20 * 86400000) delete env[k];
  localStorage.setItem(ENVIADAS, JSON.stringify(env));
}
if (TAURI) setInterval(verificaDesktop, 30000);

/* ---------- abrir junto com o Windows ---------- */
async function autoinicio(ligar) {
  if (!TAURI) return null;
  const a = await import("@tauri-apps/plugin-autostart");
  if (ligar === true) await a.enable(); else if (ligar === false) await a.disable();
  return a.isEnabled();
}

/* ---------- atualizações ---------- */
function versaoMaior(a, b) {
  const x = String(a || "0").split(".").map(Number), y = String(b || "0").split(".").map(Number);
  for (let i = 0; i < Math.max(x.length, y.length); i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); }
  return false;
}
let barraTm = null;
/* some sozinha como os outros avisos; com botão fica 10 s (a atualização continua em Configurações › Sobre). fica=true: só durante o download */
function barra(texto, botao, acao, fica) {
  clearTimeout(barraTm);
  let b = document.getElementById("aurumAtt");
  if (!b) { b = document.createElement("div"); b.id = "aurumAtt"; b.setAttribute("role", "status"); document.body.appendChild(b); }
  b.innerHTML = ""; const s = document.createElement("span"); s.textContent = texto; b.appendChild(s);
  if (botao) { const bt = document.createElement("button"); bt.type = "button"; bt.textContent = botao; bt.onclick = acao; b.appendChild(bt); }
  const x = document.createElement("button"); x.type = "button"; x.className = "x"; x.setAttribute("aria-label", "Fechar"); x.textContent = "×"; x.onclick = () => b.remove(); b.appendChild(x);
  if (!fica) barraTm = setTimeout(() => b.remove(), botao ? 10000 : 4000);
}
async function versaoApp() {
  if (TAURI) { const { getVersion } = await import("@tauri-apps/api/app"); return getVersion(); }
  if (CAP) { const { App } = await import("@capacitor/app"); return (await App.getInfo()).version; }
  return "web";
}
async function procurarAtualizacao(manual) {
  try {
    if (TAURI) {
      const { check } = await import("@tauri-apps/plugin-updater");
      const u = await check();
      if (!u) { if (manual) barra("Você já está na versão mais nova."); return false; }
      barra("Nova versão do Aurum (" + u.version + ") disponível.", "Atualizar agora", async () => {
        barra("Baixando a atualização…", null, null, true);
        await u.downloadAndInstall();
        const { relaunch } = await import("@tauri-apps/plugin-process");
        await relaunch();
      });
      return true;
    }
    if (CAP) {
      const url = CFG.atualizacoes && CFG.atualizacoes.manifesto;
      if (!url) return false;
      const m = (await http(url + "?t=" + Date.now())).json || {};
      const atual = await versaoApp();
      // a "casca" Android só precisa ser reinstalada quando mudou algo nativo (nativoMinimo); o resto chega sozinho
      if (m.android && m.web && versaoMaior(m.web.nativoMinimo, atual)) {
        barra("Nova versão do app (" + m.android.versao + "). Baixe e instale por cima; seus dados continuam.", "Baixar", async () => {
          const { Browser } = await import("@capacitor/browser");
          await Browser.open({ url: m.android.apk });
        });
        return true;
      }
      const { CapacitorUpdater } = await import("@capgo/capacitor-updater");
      const cur = await CapacitorUpdater.current();
      const vWeb = (cur && cur.bundle && cur.bundle.version && cur.bundle.version !== "builtin") ? cur.bundle.version : (window.AURUM_VERSAO_WEB || "0");
      if (m.web && versaoMaior(m.web.versao, vWeb)) {
        let b;
        try {
          // o atualizador exige a impressão digital (SHA-256) do pacote: garante que ele veio inteiro e sem alteração
          b = await CapacitorUpdater.download({ url: m.web.zip, version: m.web.versao, checksum: m.web.checksum || "" });
        } catch (e) {
          // se a atualização automática falhar, oferece o APK completo, que instala por cima sem perder dados
          barra("Não consegui baixar a atualização " + m.web.versao + " automaticamente (" + ((e && e.message) || "erro") + "). Dá para instalar o APK novo por cima.", "Baixar APK", async () => {
            const { Browser } = await import("@capacitor/browser");
            await Browser.open({ url: m.android.apk });
          });
          return false;
        }
        barra("Atualização " + m.web.versao + " pronta.", "Aplicar agora", () => CapacitorUpdater.set({ id: b.id }));
        await CapacitorUpdater.next({ id: b.id }); // se não tocar, aplica na próxima vez que abrir
        return true;
      }
      if (manual) barra("Você já está na versão mais nova.");
      return false;
    }
  } catch (e) {
    if (manual) barra("Não consegui procurar atualização agora (" + ((e && e.message) || "sem detalhes") + "). Confira a internet e tente de novo.");
  }
  return false;
}

/* ---------- botão voltar do Android ---------- */
async function voltarAndroid() {
  if (!CAP) return;
  const { App } = await import("@capacitor/app");
  App.addListener("backButton", () => {
    /* fecha o menu ou a janela de cima (web/js/inicializacao.js); antes tocava no primeiro botão da janela,
       que em Avisos era "Marcar todas como lidas" */
    if (window.AurumVoltar && window.AurumVoltar()) return;
    if ((location.hash || "#inicio") !== "#inicio") { location.hash = "inicio"; return; }
    App.minimizeApp();
  });
}

/* ---------- atalhos ao segurar o ícone (Android, v1.5.0) ----------
   O Android abre o app com um endereço aurum://novo-lancamento (ou nova-demanda, planner-hoje).
   Aqui ele é guardado e avisado às telas, que abrem a janela certa (web/js/nativo.js). */
function avisaAtalho(url) {
  if (!url || !/^aurum:\/\//.test(url)) return;
  window.AURUM_ATALHO = url;
  try { window.dispatchEvent(new CustomEvent("aurum-atalho", { detail: url })); } catch (e) { }
}
async function atalhosAndroid() {
  if (!CAP) return;
  const { App } = await import("@capacitor/app");
  App.addListener("appUrlOpen", (e) => avisaAtalho(e && e.url));
  try { const r = await App.getLaunchUrl(); if (r && r.url) avisaAtalho(r.url); } catch (e) { }
}

/* ---------- abrir links no navegador do sistema ---------- */
const abreJanela = window.open.bind(window); // guardado antes que o app troque window.open
async function abrir(url) {
  if (TAURI) { const { openUrl } = await import("@tauri-apps/plugin-opener"); return openUrl(url); }
  if (CAP) { const { Browser } = await import("@capacitor/browser"); return Browser.open({ url }); }
  abreJanela(url, "_blank", "noopener");
}

/* ---------- o objeto "claude" que o app espera ---------- */
window.claude = {
  use(nome) {
    if (nome === "db") return usaDb();
    if (nome === "mcp") return Promise.resolve(MCP);
    if (nome === "downloads") return Promise.resolve(DOWNLOADS);
    return Promise.resolve(null);
  }
};
/* Sincronizar: o Firestore já sincroniza sozinho em tempo real, mas quando o app fica
   minimizado/na bandeja (Windows) ou em segundo plano (Android) a conexão pode cair sem aviso.
   Aqui a conexão é derrubada e refeita: os ouvintes voltam a ler do servidor e o que ficou
   pendente neste aparelho é enviado. */
let sincronizando = null;
function comCodigo(code, msg) { const e = new Error(msg || code); e.code = code; return e; }
/* completo=true (botão): além de reconectar, grava e lê de volta no servidor para provar que a conta conversa com a nuvem */
function sincronizar(completo) {
  if (!fs || !usuario) return Promise.reject(comCodigo("sem-banco"));
  if (sincronizando) return sincronizando;
  const tempo = (ms) => new Promise((_, n) => setTimeout(() => n(comCodigo("demorou")), ms));
  sincronizando = (async () => {
    if (!navigator.onLine) throw comCodigo("sem-internet");
    await disableNetwork(fs);
    await enableNetwork(fs);
    ouvintes.forEach((o) => o.religa());
    try { await usuario.getIdToken(); } catch (e) { throw comCodigo("unauthenticated"); }
    if (completo) {
      const r = doc(fs, base() + "/config/sinc"), aparelho = (window.AURUM_PLATAFORMA || "app");
      await Promise.race([setDoc(r, { [aparelho]: Date.now() }, { merge: true }), tempo(12000)]);
      await Promise.race([getDocFromServer(r), tempo(12000)]);
    }
    await Promise.race([waitForPendingWrites(fs), tempo(15000)]);
    estadoSinc.servidorEm = Date.now(); estadoSinc.erro = null;
    return Date.now();
  })().catch((e) => { estadoSinc.erro = (e && e.code) || "erro"; throw e; }).finally(() => { sincronizando = null; });
  return sincronizando;
}
function estadoSincronizacao() {
  return { servidorEm: estadoSinc.servidorEm, erro: estadoSinc.erro, online: navigator.onLine, conta: usuario && usuario.email, id: usuario && usuario.uid ? usuario.uid.slice(0, 6) : "" };
}

/* ---------- Índices do Banco Central (SGS): CDI, Selic, IPCA e poupança. Só leitura, sem chave. ---------- */
async function bcb(serie, ini, fim) {
  const url = "https://api.bcb.gov.br/dados/serie/bcdata.sgs." + Number(serie) + "/dados?formato=json&dataInicial=" + encodeURIComponent(ini) + "&dataFinal=" + encodeURIComponent(fim);
  const r = await http(url, { headers: { Accept: "application/json" } });
  if (r.status !== 200 || !Array.isArray(r.json)) throw erro("bcb/" + r.status);
  return r.json;
}


/* ---------- v1.6.0 · janela do Windows sem a barra padrão ----------
 * Os botões minimizar, maximizar e fechar ficam na barra do próprio app (web/js/nativo.js).
 * Fechar continua só escondendo o Aurum perto do relógio (lib.rs). */
let janelaAtual = null;
async function jan() {
  if (!janelaAtual) { const { getCurrentWindow } = await import("@tauri-apps/api/window"); janelaAtual = getCurrentWindow(); }
  return janelaAtual;
}
function janelaFalsa() {
  // só nos testes: registra o que foi pedido, sem janela de verdade
  const ch = (window.AURUM_TESTE_JANELA_CHAMADAS = []);
  let max = false; const avisos = [];
  const muda = () => avisos.forEach((f) => f());
  return {
    minimizar: async () => { ch.push("minimizar"); },
    maximizar: async () => { ch.push("maximizar"); max = !max; muda(); },
    fechar: async () => { ch.push("fechar"); },
    maximizada: async () => max,
    aoMudar: async (f) => { avisos.push(f); }
  };
}
const janela = TAURI ? {
  minimizar: async () => (await jan()).minimize(),
  maximizar: async () => (await jan()).toggleMaximize(),
  fechar: async () => (await jan()).close(),
  maximizada: async () => (await jan()).isMaximized(),
  aoMudar: async (f) => (await jan()).onResized(() => f())
} : (TESTE && window.AURUM_TESTE_JANELA) ? janelaFalsa() : null;

window.AurumNativo = {
  bcb,
  janela,
  sincronizar, estadoSincronizacao,
  plataforma: window.AURUM_PLATAFORMA,
  chaves, salvaChaves, agendar, notificarAgora, abrir, permissaoNotif, autoinicio, procurarAtualizacao, versaoApp, sair,
  usuario: () => usuario && { email: usuario.email, nome: usuario.displayName },
  trelloKey: (CFG.trello && CFG.trello.apiKey) || "",
  teste: TESTE
};

document.addEventListener("DOMContentLoaded", async () => {
  voltarAndroid();
  atalhosAndroid();
  if (CAP) { try { const { CapacitorUpdater } = await import("@capgo/capacitor-updater"); await CapacitorUpdater.notifyAppReady(); } catch (e) { } }
  setTimeout(() => procurarAtualizacao(false), 8000);
});
