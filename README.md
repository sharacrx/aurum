# Aurum

Finanças e organização de demandas, para Windows (Tauri) e Android (Capacitor).

- `web/`: o app (HTML, CSS e JS). `web/js/nativo.js` só entra no app instalado.
- `plataforma/`: Firebase (login Google + Firestore com cópia local), ClickUp/Trello com chaves pessoais, notificações, atualizações e arquivos.
- `src-tauri/`: Windows (bandeja, abrir com o sistema, atualizador assinado).
- `android/`: projeto Android gerado pelo Capacitor.
- `scripts/build-web.mjs`: monta `dist/`. `scripts/gerar-icones.py`: ícones a partir da estrela.
- `testes/rodar.py`: testes com Firebase e APIs simulados (`npm test`).
- `.github/workflows/versao.yml`: ao marcar uma tag `v*`, gera o instalador `.exe`, o APK e os arquivos de atualização.

Configuração: copie `aurum.config.example.json` para `aurum.config.json` (ou use o segredo `AURUM_CONFIG` no GitHub).
Regras do Firestore: `firebase/firestore.rules`.
