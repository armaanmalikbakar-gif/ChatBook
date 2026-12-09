import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const buildVersion = new Date().toISOString();

export default defineConfig({
  base: './',
  plugins: [
    react(),
    {
      name: 'chatbook-release-version',
      generateBundle() {
        this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ build: buildVersion }) });
      },
    },
  ],
  define: { __CHATBOOK_BUILD__: JSON.stringify(buildVersion) },
  build: { target: 'es2017' },
});
