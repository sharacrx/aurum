# Aurum

Finanças e organização de demandas num app só, para **Windows** e **Android**.
Os dados ficam no Firebase com uma cópia no próprio aparelho: o app abre sem internet e
sincroniza o computador e o celular quando a conexão volta.

- **Finanças:** receitas e despesas, saldo previsto, faturamento por cliente, investimentos e financiamento.
- **Organização:** cronograma de demandas com ClickUp e Trello (várias contas), quadro por cliente, feriados, lista de desejos e Planner com subáreas (hábitos, diário, quadro de imagens, listas).
- **Conquistas:** estrelas, desafios e conquistas, sugeridas pelo app ou criadas por você.
- **Avisos:** notificações de boletos e entregas no horário escolhido, mesmo com o app fechado.

---

## 1. Instalar (para usar)

Baixe na página [Releases](https://github.com/sharacrx/aurum/releases/latest):

| Aparelho | Arquivo | Observação |
| --- | --- | --- |
| Windows 10/11 | `Aurum_<versão>_x64-setup.exe` | Se aparecer "O Windows protegeu o computador", toque em **Mais informações → Executar assim mesmo** (o instalador não tem certificado pago da Microsoft). |
| Android 8 ou mais novo | `Aurum-<versão>.apk` | Permita que o navegador **instale apps desconhecidos** e, se o Play Protect avisar, **Instalar mesmo assim**. |

Na primeira vez, toque em **Entrar com Google**. No Windows o login abre o navegador; no Android usa a conta do aparelho.
Para trazer dados de outro lugar: **Configurações → Dados → Restaurar de um backup**.

As chaves do ClickUp e do Trello são coladas em **Configurações → Integrações** e ficam guardadas só naquele aparelho.

---

## 2. Rodar no computador (para desenvolver)

### O que precisa estar instalado

| Ferramenta | Versão | Para quê |
| --- | --- | --- |
| [Node.js](https://nodejs.org) | 24 ou mais nova | montar o app e rodar os scripts |
| [Rust](https://rustup.rs) | estável | só para compilar a versão Windows |
| Microsoft C++ Build Tools | 2022 | só no Windows, exigido pelo Rust ([guia do Tauri](https://v2.tauri.app/start/prerequisites/)) |
| JDK + Android Studio | JDK 21 | só para compilar o APK na própria máquina |
| Python 3 + Playwright | 3.10+ | só para os testes automáticos |

O WebView2, que o Windows usa para mostrar o app, já vem no Windows 10 e 11.

### Primeira vez

```bash
git clone https://github.com/sharacrx/aurum
cd aurum
npm install
```

Crie o arquivo **`aurum.config.json`** copiando o `aurum.config.example.json` e preencha:

```json
{
  "firebase": { "apiKey": "...", "authDomain": "...", "projectId": "...", "storageBucket": "...", "messagingSenderId": "...", "appId": "..." },
  "googleDesktop": { "clientId": "...apps.googleusercontent.com", "clientSecret": "..." },
  "atualizacoes": { "manifesto": "https://github.com/sharacrx/aurum/releases/latest/download/latest-mobile.json" }
}
```

- `firebase`: Firebase → Configurações do projeto → Seus apps → app da Web. São identificadores públicos.
- `googleDesktop`: Google Cloud → APIs e serviços → Credenciais → cliente "App para computador". **Não envie este arquivo para o GitHub**: ele já está no `.gitignore`.

Para o Android, coloque também o **`google-services.json`** (Firebase → app Android) em `android/app/`.

### Comandos

| Comando | O que faz |
| --- | --- |
| `npm run build` | Monta a pasta `dist/` com o app, a camada de plataforma e as fontes. |
| `npm run dev:pc` | Abre o app do Windows em modo de desenvolvimento. |
| `npm run build:pc` | Gera o instalador do Windows em `src-tauri/target/release/bundle/nsis/`. |
| `npm run build:android` | Gera o APK em `android/app/build/outputs/apk/release/` (precisa do JDK e do Android SDK). |
| `npm test` | Testes automáticos: app com Firebase e APIs simulados, mais o script de backup. |
| `npm run backup` | Backup dos seus dados (seção 4). |
| `python3 scripts/gerar-icones.py` | Gera de novo todos os ícones a partir da estrela. |

Para olhar o app no navegador, sem login nem Firebase: `node scripts/build-web.mjs --teste` e abra `dist-teste/index.html` com um servidor local (por exemplo, `python3 -m http.server -d dist-teste`).

---

## 3. Publicar uma versão nova

A compilação é automática pelo GitHub Actions (`.github/workflows/versao.yml`).

1. Aumente `version` no `package.json` (por exemplo, `1.0.0` → `1.0.1`).
2. Mudou algo **nativo** (plugin, permissão, ícone, `capacitor.config.json`)? Aumente também `aurum.nativoMinimo` para a mesma versão. Assim o celular pede para baixar o APK novo; sem essa mudança, a atualização do celular chega sozinha.
3. Envie para o GitHub:

```bash
git commit -am "Versão 1.0.1"
git push
```

A compilação começa sozinha quando a versão do `package.json` muda (e ignora versões já publicadas). Em uns 20 minutos a página Releases recebe o instalador `.exe`, o `.apk`, o pacote web e os arquivos de atualização (`latest.json` e `latest-mobile.json`).

### Segredos do GitHub (Settings → Secrets and variables → Actions)

| Segredo | Conteúdo |
| --- | --- |
| `AURUM_CONFIG` | O `aurum.config.json` sem o `googleDesktop` (uma linha só). |
| `GOOGLE_SERVICES_JSON` | O conteúdo do `google-services.json`. |
| `AURUM_GOOGLE_DESKTOP_ID` / `AURUM_GOOGLE_DESKTOP_SECRET` | O cliente "App para computador" do Google. |
| `AURUM_TRELLO_KEY` | A chave da API do Power-Up "Aurum" no Trello (só a Key, não o Secret). Com ela, cada conta do Trello só precisa autorizar e colar o token. |
| `TAURI_SIGNING_PRIVATE_KEY` / `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` | Assinatura das atualizações do Windows. |
| `ANDROID_KEYSTORE_BASE64` / `ANDROID_KEYSTORE_SENHA` | Assinatura do APK, em base64. |

As duas assinaturas precisam ser **sempre as mesmas**: com outras, o app instalado recusa a atualização. Guarde uma cópia num lugar seguro.

---

## 4. Backup dos dados

O app já tem um backup manual em **Configurações → Dados → Backup completo → Baixar JSON**.
O script `scripts/backup.mjs` faz o mesmo pelo computador e pode ser agendado.

```bash
npm run backup                                   # salva em ./backups e guarda os 30 mais recentes
npm run backup -- --pasta "D:\Backups\Aurum"     # escolhe a pasta
npm run backup -- --manter 60                    # quantos arquivos guardar
npm run backup -- --sair                         # esquece o login guardado neste computador
```

- Na primeira vez abre o navegador para você entrar com a **mesma conta Google do app**. O login fica guardado só neste computador (`~/.aurum/backup-login.json`), e as próximas execuções rodam sem perguntar nada.
- O arquivo gerado (`aurum-backup-AAAA-MM-DD_HHMM.json`) tem o mesmo formato do backup do app e pode ser restaurado em **Configurações → Dados → Restaurar de um backup**.
- Precisa do `aurum.config.json` com `firebase` e `googleDesktop` preenchidos (seção 2).
- A pasta `backups/` está no `.gitignore`: seus dados nunca vão para o GitHub.

### Backup automático todo dia (Windows)

Abra o **Prompt de Comando** e rode, trocando o caminho da pasta do projeto:

```bat
schtasks /Create /SC DAILY /ST 20:00 /TN "Aurum - backup" /TR "cmd /c cd /d C:\Users\SEU_USUARIO\aurum && npm run backup -- --pasta \"%USERPROFILE%\Documents\Aurum backups\""
```

Para conferir ou apagar: **Agendador de Tarefas → Biblioteca → "Aurum - backup"**. Rode `npm run backup` uma vez à mão antes, para fazer o login.

---

## 5. Como o projeto está organizado

| Pasta | O que tem |
| --- | --- |
| `web/` | O app: `index.html`, `css/`, `js/`. `web/js/nativo.js` só entra no app instalado (chaves, quadros do Trello, notificações, seção App). |
| `plataforma/` | Ponte com o aparelho: login Google, Firestore com cópia local, ClickUp e Trello direto, notificações, arquivos e atualizações. |
| `src-tauri/` | Windows: janela, ícone perto do relógio, abrir com o sistema, atualizador assinado. |
| `android/` | Projeto Android (Capacitor). |
| `firebase/firestore.rules` | Regras do banco: cada conta só lê e grava os próprios dados. |
| `scripts/` | Montagem (`build-web.mjs`), backup (`backup.mjs`) e ícones (`gerar-icones.py`). |
| `testes/` | Testes automáticos com dados fictícios. |
| `.github/workflows/` | Testes a cada envio e compilação das versões. |

## 6. Segurança

- Seus dados ficam em `users/<sua conta>` no Firestore, e as regras só deixam a própria conta ler e gravar.
- As chaves do ClickUp e do Trello ficam só no aparelho onde foram coladas. Elas não vão para a nuvem, o GitHub ou o backup.
- O Aurum só **lê** o ClickUp e o Trello: nada é alterado lá.
- Os índices do “Como rende” (CDI, Selic, IPCA e poupança) vêm da API pública do Banco Central (`api.bcb.gov.br`), sem chave e sem enviar nenhum dado seu.
- Nunca envie `aurum.config.json`, `google-services.json`, chaves de assinatura ou backups para o repositório.
