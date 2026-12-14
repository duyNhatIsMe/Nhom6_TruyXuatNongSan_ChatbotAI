import { fileURLToPath } from 'node:url';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const backendDir = fileURLToPath(new URL('../backend/', import.meta.url));
  const port = Number(loadEnv(mode, backendDir, 'PORT').PORT || 4000);
  const target = 'http://127.0.0.1:' + port;

  return {
    plugins: [react()],
    server: {
      port: 5173,
      host: true,
      allowedHosts: true,
      proxy: {
        '/api': { target, changeOrigin: true },
        '/uploads': { target, changeOrigin: true },
        '/api-docs': { target, changeOrigin: true },
      },
    },
    preview: {
      port: 5173,
      host: true,
    },
  };
});
