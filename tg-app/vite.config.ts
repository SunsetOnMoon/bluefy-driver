import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * Сборка кладётся в ../webapp, чтобы URL Mini App остался прежним:
 *   https://<host>/webapp/
 * base './' — чтобы работал и подпуть (GitHub Pages /repo/webapp/).
 */
export default defineConfig({
  plugins: [react()],
  base: './',
  server: {
    port: 5173,
    fs: { allow: ['..'] },
  },
  build: {
    outDir: '../webapp',
    emptyOutDir: true,
    target: 'es2020',
  },
});
