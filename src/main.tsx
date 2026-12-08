import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App';
// Inter (biến thiên) tự host, có bộ ký tự tiếng Việt. Chỉ dùng cho máy không có SF Pro.
import '@fontsource-variable/lexend-deca';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
