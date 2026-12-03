
import * as esbuild from 'esbuild';
import { copyFile } from 'node:fs/promises';

const configuracoes = [
  {
    entryPoints: ['client/src/extension.ts'],
    outfile: 'client/out/extension.js',
    bundle: true,
    platform: 'node',
    format: 'cjs',
    external: ['vscode'],
    sourcemap: false,
    minify: false,
    logLevel: 'info'
  },
  {
    entryPoints: ['server/src/server.ts'],
    outfile: 'server/out/server.js',
    bundle: true,
    platform: 'node',
    format: 'cjs',
    sourcemap: false,
    minify: false,
    logLevel: 'info'
  }
];

for (const configuracao of configuracoes) {
  await esbuild.build(configuracao);
}

await copyFile(
  'node_modules/vscode-oniguruma/release/onig.wasm',
  'client/out/onig.wasm'
);
