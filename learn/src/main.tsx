import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
// Font: SF của máy trên iPhone/iPad/Mac; máy khác dùng Inter (gần SF nhất).
import '@fontsource-variable/inter/opsz.css';
// Font Andika cho Tiếng Anh: chữ a, g viết một nét như bé tập viết ở lớp 1, I và l khác nhau rõ. Chỉ nạp phần Latin và tiếng Việt.
import '@fontsource/andika/latin-400.css';
import '@fontsource/andika/latin-700.css';
import '@fontsource/andika/vietnamese-400.css';
import '@fontsource/andika/vietnamese-700.css';
import App from './App';
import './styles.css';
import './en-theme.css';
import './theme'; // theo dõi máy đổi sáng/tối

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// Cài như ứng dụng (PWA). Chỉ bật ở bản build: khi phát triển, service worker dễ giữ bản cũ.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => undefined);
  });
}
