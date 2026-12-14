#!/usr/bin/env node
// Backup do Aurum: baixa todos os seus dados do Firebase para um arquivo JSON no computador.
// O arquivo tem o mesmo formato do "Backup completo" do app, então pode ser restaurado em
// Configurações → Dados → Restaurar de um backup.
//
// Uso:
//   npm run backup                          → salva em ./backups e mantém os 30 mais recentes
//   npm run backup -- --pasta "D:\Backups"  → escolhe a pasta
//   npm run backup -- --manter 60           → quantos arquivos guardar (os mais antigos são apagados)
//   npm run backup -- --sair                → esquece o login guardado neste computador
//
// Na primeira vez abre o navegador para você entrar com a mesma conta Google do app.
// Depois disso o login fica guardado (só neste computador) e o backup roda sozinho,
// o que permite agendar no Agendador de Tarefas do Windows (veja o README).
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import http from "node:http";
import crypto from "node:crypto";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const opcao = (n, padrao) => { const i = args.indexOf("--" + n); return i >= 0 && args[i + 1] && !args[i + 1].startsWith("--") ? args[i + 1] : padrao; };
const PASTA = path.resolve(opcao("pasta", path.join(RAIZ, "backups")));
const MANTER = Math.max(1, parseInt(opcao("manter", "30"), 10) || 30);
const TESTE = process.env.AURUM_BACKUP_TESTE; // arquivo com dados simulados (só para os testes automáticos)
const LOGIN = path.join(os.homedir(), ".aurum", "backup-login.json");

const COLECOES = ["lancamentos", "carteira", "metas", "clientes", "demandas", "invest_hist", "ext_estado", "tags_cliente", "desejos", "desejos_listas", "mural", "eventos", "planner"];
const CONFIGS = ["contrato", "invest", "conta", "perfil", "categorias", "textos", "notas", "clickup", "trello", "avisos", "ordemClientes", "gamificacao", "planner"];

const pad = (n) => String(n).padStart(2, "0");
function carimbo(d = new Date()) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) + "_" + pad(d.getHours()) + pad(d.getMinutes()); }
const pl = (n, um, varios) => n + " " + (n === 1 ? um : varios);
function sem(o, ...campos) { const c = Object.assign({}, o); campos.forEach((k) => delete c[k]); return c; }

/* monta o JSON no mesmo formato que o app exporta e restaura */
export async function montaBackup(leitor) {
  const col = {};
  for (const n of COLECOES) col[n] = await leitor.colecao(n);
  const cfg = {};
  for (const n of CONFIGS) cfg[n] = (await leitor.documento("config/" + n)) || {};
  const porId = (L, conv) => { const o = {}; L.forEach((d) => { o[d.id] = conv(d); }); return o; };
  const saldos = {}; col.invest_hist.forEach((d) => { if (typeof d.saldo === "number") saldos[d.id] = d.saldo; });
  const textos = {}; (cfg.textos.lista || []).forEach((x) => { if (x && x.k && x.v) textos[x.k] = String(x.v); });
  return {
    app: "Aurum",
    geradoEm: new Date().toISOString(),
    origem: "script de backup",
    lancamentos: col.lancamentos.map((d) => sem(d, "parc")),
    contrato: cfg.contrato,
    carteira: col.carteira,
    metas: col.metas,
    desejos: col.desejos,
    desejosListas: col.desejos_listas,
    saldosInvestimento: saldos,
    configInvest: cfg.invest,
    clientes: col.clientes,
    demandas: col.demandas,
    textos,
    categorias: cfg.categorias,
    perfil: cfg.perfil,
    conta: cfg.conta,
    extEstado: porId(col.ext_estado, (d) => sem(d, "id")),
    tagsCliente: porId(col.tags_cliente, (d) => d.tags || []),
    notas: typeof cfg.notas.texto === "string" ? cfg.notas.texto : "",
    cfgClickup: cfg.clickup,
    cfgTrello: cfg.trello,
    avisosLidos: Array.isArray(cfg.avisos.lidos) ? cfg.avisos.lidos : [],
    avisosVistos: cfg.avisos.vistos && typeof cfg.avisos.vistos === "object" ? cfg.avisos.vistos : {},
    mural: col.mural,
    ordemClientes: Array.isArray(cfg.ordemClientes.ids) ? cfg.ordemClientes.ids : [],
    gamificacao: cfg.gamificacao,
    eventos: col.eventos,
    planner: col.planner,
    cfgPlanner: cfg.planner
  };
}

/* guarda os N backups mais recentes e apaga os mais antigos */
export function limpaAntigos(pasta, manter) {
  const L = fs.readdirSync(pasta).filter((f) => /^aurum-backup-.*\.json$/.test(f)).sort();
  const apagar = L.slice(0, Math.max(0, L.length - manter));
  apagar.forEach((f) => fs.unlinkSync(path.join(pasta, f)));
  return apagar.length;
}

/* ---------- login com Google (mesmo cliente de computador do app) ---------- */
function abreNavegador(url) {
  const cmd = process.platform === "win32" ? ["cmd", ["/c", "start", "", url.replace(/&/g, "^&")]] : process.platform === "darwin" ? ["open", [url]] : ["xdg-open", [url]];
  try { spawn(cmd[0], cmd[1], { stdio: "ignore", detached: true }).unref(); } catch (e) { }
  console.log("\nSe o navegador não abrir, copie este endereço:\n" + url + "\n");
}
async function token(campos) {
  const r = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(campos) });
  const j = await r.json();
  if (!r.ok) throw new Error("O Google recusou o login (" + (j.error_description || j.error || r.status) + ").");
  return j;
}
async function loginGoogle(g) {
  // 1) login guardado: renova sem abrir o navegador
  try {
    const salvo = JSON.parse(fs.readFileSync(LOGIN, "utf8"));
    if (salvo.refresh_token) {
      const t = await token({ client_id: g.clientId, client_secret: g.clientSecret || "", refresh_token: salvo.refresh_token, grant_type: "refresh_token" });
      if (t.id_token) return t.id_token;
    }
  } catch (e) { /* sem login guardado ou expirado: entra de novo */ }
  // 2) primeira vez: navegador + endereço local
  const b64 = (b) => b.toString("base64url");
  const verificador = b64(crypto.randomBytes(48));
  const desafio = b64(crypto.createHash("sha256").update(verificador).digest());
  const estado = b64(crypto.randomBytes(16));
  const { codigo, volta } = await new Promise((ok, falha) => {
    const srv = http.createServer((req, res) => {
      const u = new URL(req.url, "http://127.0.0.1");
      if (u.searchParams.get("state") !== estado) { res.writeHead(404); res.end(); return; }
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end('<body style="font-family:sans-serif;text-align:center;padding:60px;background:#fbf1e8"><div style="font-size:48px">⭐</div><h1>Pronto!</h1><p>O backup do Aurum vai começar. Pode fechar esta aba.</p></body>');
      srv.close();
      const c = u.searchParams.get("code");
      c ? ok({ codigo: c, volta: srv.volta }) : falha(new Error("Login cancelado."));
    });
    srv.listen(0, "127.0.0.1", () => {
      const porta = srv.address().port;
      srv.volta = "http://127.0.0.1:" + porta;
      const q = new URLSearchParams({ client_id: g.clientId, redirect_uri: srv.volta, response_type: "code", scope: "openid email profile", code_challenge: desafio, code_challenge_method: "S256", state: estado, access_type: "offline", prompt: "consent select_account" });
      console.log("Abrindo o navegador para você entrar com a conta Google do Aurum…");
      abreNavegador("https://accounts.google.com/o/oauth2/v2/auth?" + q.toString());
      setTimeout(() => { srv.close(); falha(new Error("O login demorou mais de 5 minutos. Rode o backup de novo.")); }, 5 * 60 * 1000).unref();
    });
    srv.on("error", falha);
  });
  const t = await token({ code: codigo, client_id: g.clientId, client_secret: g.clientSecret || "", redirect_uri: volta, grant_type: "authorization_code", code_verifier: verificador });
  if (t.refresh_token) {
    fs.mkdirSync(path.dirname(LOGIN), { recursive: true });
    fs.writeFileSync(LOGIN, JSON.stringify({ refresh_token: t.refresh_token, salvoEm: new Date().toISOString() }), { mode: 0o600 });
  }
  return t.id_token;
}

/* ---------- leitura do Firebase ---------- */
async function leitorFirebase(cfg) {
  const { initializeApp } = await import("firebase/app");
  const { getAuth, inMemoryPersistence, setPersistence, signInWithCredential, GoogleAuthProvider } = await import("firebase/auth");
  const { getFirestore, collection, getDocs, doc, getDoc } = await import("firebase/firestore");
  const g = Object.assign({}, cfg.googleDesktop || {});
  if (process.env.AURUM_GOOGLE_DESKTOP_ID) g.clientId = process.env.AURUM_GOOGLE_DESKTOP_ID;
  if (process.env.AURUM_GOOGLE_DESKTOP_SECRET) g.clientSecret = process.env.AURUM_GOOGLE_DESKTOP_SECRET;
  if (!g.clientId) throw new Error("Falta o cliente de computador do Google: preencha googleDesktop em aurum.config.json ou as variáveis AURUM_GOOGLE_DESKTOP_ID e AURUM_GOOGLE_DESKTOP_SECRET (veja o README).");
  const app = initializeApp(cfg.firebase);
  const auth = getAuth(app); await setPersistence(auth, inMemoryPersistence);
  const idToken = await loginGoogle(g);
  const { user } = await signInWithCredential(auth, GoogleAuthProvider.credential(idToken));
  console.log("Conta: " + user.email);
  const fsdb = getFirestore(app), base = "users/" + user.uid;
  return {
    async colecao(n) { const s = await getDocs(collection(fsdb, base + "/" + n)); return s.docs.map((d) => Object.assign({ id: d.id }, d.data())); },
    async documento(p) { const s = await getDoc(doc(fsdb, base + "/" + p)); return s.exists() ? s.data() : null; },
    fim: () => process.exit(0)
  };
}
/* dados simulados (testes automáticos): um JSON { "caminho/do/doc": {dados} } */
function leitorTeste(arq) {
  const S = JSON.parse(fs.readFileSync(arq, "utf8"));
  const base = "users/u1/";
  return {
    async colecao(n) { const pre = base + n + "/"; return Object.keys(S).filter((k) => k.startsWith(pre) && !k.slice(pre.length).includes("/")).map((k) => Object.assign({ id: k.slice(pre.length) }, S[k])); },
    async documento(p) { return S[base + p] || null; },
    fim: () => { }
  };
}

async function principal() {
  if (args.includes("--sair")) { try { fs.unlinkSync(LOGIN); } catch (e) { } console.log("Login do backup esquecido neste computador."); return; }
  let leitor;
  if (TESTE) leitor = leitorTeste(TESTE);
  else {
    const arq = path.join(RAIZ, "aurum.config.json");
    if (!fs.existsSync(arq)) throw new Error("Não achei o aurum.config.json na pasta do projeto (veja o README).");
    leitor = await leitorFirebase(JSON.parse(fs.readFileSync(arq, "utf8")));
  }
  console.log("Baixando seus dados…");
  const b = await montaBackup(leitor);
  fs.mkdirSync(PASTA, { recursive: true });
  const nome = "aurum-backup-" + carimbo() + ".json";
  fs.writeFileSync(path.join(PASTA, nome), JSON.stringify(b, null, 2));
  const apagados = limpaAntigos(PASTA, MANTER);
  console.log("✓ Backup salvo: " + path.join(PASTA, nome));
  console.log("  " + pl(b.lancamentos.length, "lançamento", "lançamentos") + ", " + pl(b.clientes.length, "cliente", "clientes") + ", " + pl(b.demandas.length, "demanda", "demandas") + ", " + pl(b.carteira.length, "investimento", "investimentos") + " e " + pl(b.metas.length, "meta", "metas") + "." + (apagados ? " " + pl(apagados, "backup antigo apagado", "backups antigos apagados") + "." : ""));
  leitor.fim();
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  principal().catch((e) => { console.error("✗ " + (e && e.message || e)); process.exit(1); });
}
