import path from 'path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(new URL('./package.json', import.meta.url)));
const packagesDir = path.resolve(__dirname, '../../packages');

function resolveSharedPackageDeps(): Plugin {
  const appImporter = path.resolve(__dirname, 'src/main.tsx');
  return {
    name: 'resolve-shared-package-deps',
    async resolveId(source, importer, options) {
      if (
        importer &&
        !source.startsWith('.') &&
        !source.startsWith('/') &&
        !path.isAbsolute(source) &&
        path.resolve(importer).startsWith(packagesDir)
      ) {
        return this.resolve(source, appImporter, { ...options, skipSelf: true });
      }
      return null;
    },
  };
}

export default defineConfig({
  base: './',
  build: {
    target: 'es2020',
    outDir: 'dist',
    sourcemap: false,
    reportCompressedSize: false,
  },
  server: {
    host: '0.0.0.0',
    port: 8080,
    cors: true,
    proxy: {
      '/api': {
        target: 'http://localhost:4000',
        changeOrigin: true,
      },
      '/uploads': {
        target: 'http://localhost:4000',
        changeOrigin: true,
      },
    },
  },
  plugins: [resolveSharedPackageDeps(), react()],
  resolve: {
    dedupe: ['react', 'react-dom', 'lucide-react', 'framer-motion'],
    alias: {
      '@': path.resolve(__dirname, './src'),
      '@project/components': path.resolve(__dirname, '../../packages/components'),
    },
  },
});
