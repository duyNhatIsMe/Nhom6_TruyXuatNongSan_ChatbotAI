import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

function localApi() {
  return {
    name: 'd4t-local-api',
    apply: 'serve',
    async configureServer(server) {
      const requireBackend = createRequire(import.meta.url);
      const api = await requireBackend('../backend/src/devApi.cjs')();
      server.middlewares.use((req, res, next) => {
        if (/^\/(api|api-docs|uploads)([/.?]|$)/.test(req.url)) {
          return api(req, res, next);
        }
        next();
      });
      server.config.logger.info('[D4T] API ready on the frontend port (embedded Express)');
    },
  };
}

export default defineConfig(({ mode }) => {
  const backendDir = fileURLToPath(new URL('../backend/', import.meta.url));
  const env = loadEnv(mode, backendDir, ['PORT', 'D4T_EMBED_API']);
  const embedded = env.D4T_EMBED_API === '1';
  const target = 'http://127.0.0.1:' + Number(env.PORT || 4000);
  const proxy = {
    '/api': { target, changeOrigin: true },
    '/uploads': { target, changeOrigin: true },
    '/api-docs': { target, changeOrigin: true },
  };

  return {
    plugins: [react(), embedded && localApi()],
    server: {
      port: 5173,
      host: true,
      allowedHosts: true,
      proxy: embedded ? undefined : proxy,
    },
    preview: { port: 5173, host: true, proxy },
  };
});
