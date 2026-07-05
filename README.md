# DiagramOS — Frontend

React 19 + Vite + TypeScript SPA. See the [root README](../README.md) for full setup, architecture, and feature docs.

```bash
npm install
npm run dev      # http://localhost:5173 (proxies /api and /socket.io to backend on :5176)
npm run build    # typecheck + production bundle
```

Optional `frontend/.env` for OAuth buttons:

```env
VITE_GOOGLE_CLIENT_ID=...
VITE_GITHUB_CLIENT_ID=...
```
