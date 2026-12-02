
import * as esbuild from 'esbuild';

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
