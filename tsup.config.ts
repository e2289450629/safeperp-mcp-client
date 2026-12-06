import { defineConfig } from 'tsup';

export default defineConfig({
  entry: {
    index: 'src/index.ts',
    cli: 'src/cli.ts',
  },
  format: ['esm'],
  target: 'node20',
  dts: {
    entry: {
      index: 'src/index.ts',
    },
    resolve: true,
  },
  clean: true,
  sourcemap: false,
  external: ['@modelcontextprotocol/sdk', 'zod'],
});
