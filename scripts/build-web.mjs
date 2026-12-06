// Monta a pasta dist/ usada pelo Windows (Tauri) e pelo Android (Capacitor).
// Uso: node scripts/build-web.mjs            (app de verdade)
//      node scripts/build-web.mjs --teste    (Firebase e APIs simulados, para os testes automáticos)
import { build } from "esbuild";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const TESTE = process.argv.includes("--teste");
const DIST = path.join(RAIZ, TESTE ? "dist-teste" : "dist");
const pkg = JSON.parse(fs.readFileSync(path.join(RAIZ, "package.json"), "utf8"));

// 1) configuração: aurum.config.json + segredos do GitHub (variáveis de ambiente)
const arqCfg = path.join(RAIZ, "aurum.config.json");
let cfg = JSON.parse(fs.readFileSync(fs.existsSync(arqCfg) ? arqCfg : path.join(RAIZ, "aurum.config.example.json"), "utf8"));
delete cfg._leia;
cfg.googleDesktop = cfg.googleDesktop || {};
if (process.env.AURUM_GOOGLE_DESKTOP_ID) cfg.googleDesktop.clientId = process.env.AURUM_GOOGLE_DESKTOP_ID;
if (process.env.AURUM_GOOGLE_DESKTOP_SECRET) cfg.googleDesktop.clientSecret = process.env.AURUM_GOOGLE_DESKTOP_SECRET;
if (process.env.AURUM_TRELLO_KEY) cfg.trello = { apiKey: process.env.AURUM_TRELLO_KEY };
if (process.env.AURUM_MANIFESTO) cfg.atualizacoes = { manifesto: process.env.AURUM_MANIFESTO };
if (!TESTE && !(cfg.firebase && cfg.firebase.apiKey)) console.warn("⚠ aurum.config.json sem os dados do Firebase: o login não vai funcionar.");
fs.writeFileSync(path.join(RAIZ, "plataforma", "_config.gerado.json"), JSON.stringify(cfg, null, 2));

// 2) copia o app
fs.rmSync(DIST, { recursive: true, force: true });
fs.cpSync(path.join(RAIZ, "web"), DIST, { recursive: true });

// 3) fontes dentro do app (funciona sem internet)
const fontes = path.join(DIST, "fonts");
fs.mkdirSync(fontes, { recursive: true });
const F = [["poppins", "Poppins", [500, 600, 700]], ["open-sans", "Open Sans", [400, 500, 600, 700]]];
let css = "";
for (const [pac, fam, pesos] of F) for (const w of pesos) {
  const nome = `${pac}-latin-${w}-normal.woff2`;
  fs.copyFileSync(path.join(RAIZ, "node_modules/@fontsource", pac, "files", nome), path.join(fontes, nome));
  css += `@font-face{font-family:"${fam}";font-style:normal;font-weight:${w};font-display:swap;src:url(${nome}) format("woff2")}\n`;
}
fs.writeFileSync(path.join(fontes, "fontes.css"), css);

// 4) camada de plataforma (Firebase, chaves, notificações…) num arquivo só
await build({
  entryPoints: [path.join(RAIZ, "plataforma/index.js")],
  bundle: true, format: "iife", target: ["chrome105", "safari15"], minify: !TESTE,
  outfile: path.join(DIST, "plataforma.js"),
  alias: TESTE ? {
    "firebase/app": path.join(RAIZ, "testes/falsos/firebase-app.js"),
    "firebase/firestore": path.join(RAIZ, "testes/falsos/firebase-firestore.js"),
    "firebase/auth": path.join(RAIZ, "testes/falsos/firebase-auth.js"),
    "@capacitor-firebase/authentication": path.join(RAIZ, "testes/falsos/capacitor-firebase-auth.js")
  } : {},
  logLevel: "warning"
});

// 5) index.html do app instalado
let html = fs.readFileSync(path.join(DIST, "index.html"), "utf8");
html = html
  .replace(/<link rel="preconnect"[^>]*>\s*/g, "")
  .replace(/<link href="https:\/\/fonts\.googleapis\.com[^>]*>/, '<link rel="stylesheet" href="fonts/fontes.css">')
  .replace('<link rel="stylesheet" href="css/app.css">', '<link rel="stylesheet" href="css/app.css">\n<link rel="stylesheet" href="css/nativo.css">\n<script>window.AURUM_VERSAO_WEB=' + JSON.stringify(pkg.version) + (TESTE ? ";window.AURUM_TESTE=true" : "") + '</script>\n<script src="plataforma.js"></script>')
  .replace('<script src="js/inicializacao.js"></script>', '<script src="js/inicializacao.js"></script>\n<script src="js/nativo.js"></script>');
if (!html.includes("plataforma.js") || !html.includes("js/nativo.js")) throw new Error("Não consegui ajustar o index.html");
fs.writeFileSync(path.join(DIST, "index.html"), html);
fs.writeFileSync(path.join(DIST, "versao.json"), JSON.stringify({ versao: pkg.version }));
console.log("✓ " + path.relative(RAIZ, DIST) + " pronto (versão " + pkg.version + (TESTE ? ", modo de teste" : "") + ")");
