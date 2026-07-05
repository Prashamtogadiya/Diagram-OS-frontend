import path from 'node:path';
import { defineConfig, type ProxyOptions } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const BACKEND = 'http://localhost:5176';

// When the backend is down/restarting the dev proxy would otherwise dump
// an ECONNREFUSED/ECONNRESET stack trace and leave the request hanging.
// Log one clean line and return a proper 503 so the client's refresh()
// rejects cleanly instead of seeing a reset socket.
let lastWarn = 0;
const quietProxyError: ProxyOptions['configure'] = (proxy) => {
  proxy.on('error', (err, _req, res) => {
    const code = (err as NodeJS.ErrnoException).code ?? err.message;
    // Throttle so a burst of failed calls doesn't spam the console.
    if (Date.now() - lastWarn > 2000) {
      lastWarn = Date.now();
      console.warn(`[proxy] backend unavailable (${code}) — is the API running on ${BACKEND}?`);
    }
    const httpRes = res as import('node:http').ServerResponse | undefined;
    if (httpRes && 'writeHead' in httpRes && !httpRes.headersSent && !httpRes.writableEnded) {
      httpRes.writeHead(503, { 'Content-Type': 'application/json' });
      httpRes.end(JSON.stringify({ success: false, message: 'Backend unavailable' }));
    }
  });
};

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { '@': path.resolve(__dirname, 'src') },
  },
  server: {
    proxy: {
      '/api': { target: BACKEND, changeOrigin: true, configure: quietProxyError },
      '/socket.io': { target: BACKEND, ws: true, configure: quietProxyError },
    },
  },
});
