import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import '@fontsource/andika/latin-400.css';
import '@fontsource/andika/vietnamese-400.css';
import '@fontsource/andika/latin-700.css';
import '@fontsource/andika/vietnamese-700.css';
import App, {OfflineNotice} from './App';
import './styles.css';

createRoot(document.getElementById('root')!).render(<StrictMode><OfflineNotice /><App /></StrictMode>);

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js').catch(() => {
    // The web reader stays usable when the browser disables service workers.
  });
}
