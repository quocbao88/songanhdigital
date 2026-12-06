import react from '@vitejs/plugin-react';
import {defineConfig} from 'vite';

// Trang tĩnh: build ra dist/ và đưa thẳng lên Cloudflare Pages.
export default defineConfig({
  plugins: [react()],
  build: {
    target: 'es2020',
  },
});
