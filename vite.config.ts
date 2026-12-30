import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import { lan } from './tools/lan.mjs';

/** Changes with anything that two linked computers must have in common: the simulation, and what they say to each other. */
const rules = createHash('sha256');
for (const f of [...readdirSync('src/sim').sort().map((n) => `src/sim/${n}`), 'src/net/protocol.ts', 'src/net/rollback.ts', 'src/net/versus.ts', 'src/net/meet.ts']) rules.update(f).update(readFileSync(f));

export default defineConfig({
  define: { __RULES__: JSON.stringify(rules.digest('hex').slice(0, 12)) },
  plugins: [lan()],
  build: {
    target: 'es2022',
    // three.js is one lazily loaded, long-cached vendor chunk
    chunkSizeWarningLimit: 700,
    rolldownOptions: { input: ['index.html', 'admin.html'], output: { codeSplitting: { groups: [{ name: 'three', test: /node_modules\/three/ }] } } },
  },
});
