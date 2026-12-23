// Build configuration for production and isolated QA. Runtime API connectivity still belongs to the live client.

import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { defineConfig } from 'vitest/config';

/* `vite build` writes a normal static site. `vite build --mode single` writes one self-contained HTML file for sharing. */
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [react(), ...(mode === 'single' ? [viteSingleFile()] : [])],
  build: { ...(mode==='qa'?{rollupOptions:{input:'test-browser.html'}}:{}), outDir: mode === 'qa' ? 'dist-qa' : mode === 'single' ? 'dist-single' : 'dist', chunkSizeWarningLimit: 1500, assetsInlineLimit: mode === 'single' ? 100_000_000 : 4096 },
  test: { environment: 'jsdom', globals: true, setupFiles: './src/test/setup.ts', css: false, testTimeout: 15000 },
}));
