# NostalTV — Streaming, Alertas e Preservação Digital

Plataforma web construída com React, TypeScript, Vite, Node.js (Express), HLS.js e banco de dados SQLite integrado (`node:sqlite`) com autenticação própria e armazenamento local de arquivos.

## Estrutura do Projeto

- `server.ts` e `server/` — API Express, banco SQLite integrado (`data/nostaltv.db`), sessões seguras (`scrypt` + cookies `HttpOnly`), armazenamento local para o RetroMemorial e controle de acesso por papel (`user`, `moderator`, `admin`).
- `src/pages/` — Páginas públicas, autenticação, conta, streaming, programação, alertas, RetroMemorial estilo GitHub e painel administrativo (`/admin`).
- `src/components/` — Cabeçalho, rodapé, player HLS adaptativo (`HlsPlayer.tsx`) e estados de interface.

## Execução Local e Deploy (GitHub / Render / Railway / Servidor Node)

1. Copie `.env.example` caso deseje definir `ADMIN_PASSCODE` ou `APP_URL` (opcional — sem variáveis extras, o banco SQLite e o painel de configuração inicial do administrador funcionam automaticamente).
2. Instale as dependências e rode o projeto:
   ```bash
   npm install
   npm run dev
   ```
3. Ao acessar `/admin` ou `/login` pela primeira vez sem `ADMIN_PASSCODE`, utilize a opção **Configurar Administrador Inicial** para criar a conta administrativa no banco de dados local.
4. Build de produção:
   ```bash
   npm run build
   npm start
   ```
