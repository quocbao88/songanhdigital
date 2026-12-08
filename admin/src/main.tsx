import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import '@fontsource-variable/lexend-deca';
import App from './App';
import './styles.css';
import './theme'; // theo dõi máy đổi sáng/tối khi đang để "Theo máy"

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
