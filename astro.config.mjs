import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://infaq.danasrai.com',
  output: 'static',
  compressHTML: true,
  build: {
    inlineStylesheets: 'never',
  },
  vite: {
    build: {
      assetsInlineLimit: 0,
    },
  },
});
