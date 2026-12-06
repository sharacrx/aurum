// Teste do script de backup com dados simulados: formato igual ao do app e limpeza dos antigos.
import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
const RAIZ = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "aurum-bk-"));
const S = {
  "users/u1/lancamentos/a": { tipo: "saida", mes: "2026-12", descricao: "Internet", valor: 99.9, parc: "x" },
  "users/u1/lancamentos/b": { tipo: "entrada", mes: "2026-12", descricao: "Cliente A", valor: 1500 },
  "users/u1/clientes/c1": { nome: "Cliente A" },
  "users/u1/invest_hist/2026-11": { mes: "2026-11", saldo: 1234.5 },
  "users/u1/tags_cliente/c1": { tags: [{ nome: "Urgente", cor: "org" }] },
  "users/u1/config/textos": { lista: [{ k: "v-organizacao|Apresentação", v: "Visão" }] },
  "users/u1/config/notas": { texto: "lembrar do boleto" },
  "users/u1/config/perfil": { nome: "Teste", horaAviso: "07:30" },
  "users/u2/lancamentos/z": { descricao: "de outra conta" }
};
const arq = path.join(tmp, "dados.json"); fs.writeFileSync(arq, JSON.stringify(S));
for (let i = 1; i <= 3; i++) fs.writeFileSync(path.join(tmp, "aurum-backup-2020-01-0" + i + "_0000.json"), "{}");
const saida = execFileSync("node", [path.join(RAIZ, "scripts/backup.mjs"), "--pasta", tmp, "--manter", "2"], { env: { ...process.env, AURUM_BACKUP_TESTE: arq }, encoding: "utf8" });
const novos = fs.readdirSync(tmp).filter((f) => f.startsWith("aurum-backup-")).sort();
assert.equal(novos.length, 2, "mantém só os 2 mais recentes");
const b = JSON.parse(fs.readFileSync(path.join(tmp, novos[1]), "utf8"));
assert.equal(b.app, "Aurum");
assert.equal(b.lancamentos.length, 2, "só os dados da própria conta");
assert.ok(b.lancamentos.every((d) => d.id && !("parc" in d)));
assert.deepEqual(b.saldosInvestimento, { "2026-11": 1234.5 });
assert.deepEqual(b.tagsCliente, { c1: [{ nome: "Urgente", cor: "org" }] });
assert.deepEqual(b.textos, { "v-organizacao|Apresentação": "Visão" });
assert.equal(b.notas, "lembrar do boleto");
assert.equal(b.perfil.horaAviso, "07:30");
console.log("✓ backup: formato do app, só a própria conta e limpeza dos antigos\n" + saida.trim().split("\n").map((l) => "   " + l).join("\n"));
