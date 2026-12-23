import react from '@vitejs/plugin-react';
import {readFileSync} from 'node:fs';
import {defineConfig, type Plugin} from 'vite';

/** Dữ liệu chữ tiếng Việt cho bộ đọc ảnh (src/ocr.tsx): phải giữ đúng tên file nên chép riêng, không qua mã băm. */
const ocrData = (): Plugin => ({
  name: 'ocr-data',
  generateBundle() {
    const source = readFileSync(new URL('./node_modules/@tesseract.js-data/vie/4.0.0_best_int/vie.traineddata.gz', import.meta.url));
    this.emitFile({type: 'asset', fileName: 'ocr/vie.traineddata.gz', source});
  },
});

export default defineConfig({
  plugins: [react(), ocrData()],
  build: {target: 'es2020'},
});
