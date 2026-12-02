import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

export default defineConfig({
  plugins: [react(), tailwindcss(), viteSingleFile()],
  base: './',
  server: {
    proxy: {
      // Google Books Ngrams has no CORS headers; route it through the dev server.
      '/ngrams': {
        target: 'https://books.google.com',
        changeOrigin: true,
      },
    },
  },
});
