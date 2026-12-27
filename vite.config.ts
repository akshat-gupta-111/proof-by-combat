import { defineConfig } from 'vite';
import { lan } from './tools/lan.mjs';

export default defineConfig({
  plugins: [lan()],
  build: {
    target: 'es2022',
    // three.js is one lazily loaded, long-cached vendor chunk
    chunkSizeWarningLimit: 700,
    rolldownOptions: { input: ['index.html', 'admin.html'], output: { codeSplitting: { groups: [{ name: 'three', test: /node_modules\/three/ }] } } },
  },
});
