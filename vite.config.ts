import path from 'node:path';
import { defineConfig, type ProxyOptions } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const BACKEND = 'http://localhost:5176';

// Swallow the noisy ECONNRESET stack traces the dev proxy prints while
// the backend restarts (tsx watch). The client already handles the
// failed request gracefully; we just log one clean line.
const quietProxyError: ProxyOptions['configure'] = (proxy) => {
  proxy.on('error', (err) => {
    const code = (err as NodeJS.ErrnoException).code ?? err.message;
    console.warn(`[proxy] backend unavailable (${code}) — is the API running on ${BACKEND}?`);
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
