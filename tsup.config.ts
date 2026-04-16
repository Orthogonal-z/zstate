import { defineConfig } from 'tsup';

export default defineConfig({
  entry: ['src/index.ts'],
  format: ['cjs', 'esm'],
  dts: true,
  clean: true,
  sourcemap: true,
  splitting: false,
  treeshake: true,
  external: ['react'],
  // React Native compatibility — don't inject React automatically
  esbuildOptions(options) {
    options.jsx = 'automatic';
  },
});
