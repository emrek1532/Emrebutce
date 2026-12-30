import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { trackViewport } from './utils/viewport';
import { applyPalette, readPalette } from './utils/palette';

applyPalette(readPalette());
trackViewport();

// Register Service Worker for PWA installability in Chrome / Android
if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js')
      .then((reg) => {
        console.log('✅ Cebim Service Worker registered successfully:', reg.scope);
      })
      .catch((err) => {
        console.warn('Service worker registration failed:', err);
      });
  });
}

// Yayın yenilenince eski ekran dosyaları kalkar: açık kalan uygulama bir kez kendini tazeler
window.addEventListener('vite:preloadError', (e) => {
  const last = Number(sessionStorage.getItem('cebim_reload') || 0);
  if (Date.now() - last < 30000) return;
  e.preventDefault();
  sessionStorage.setItem('cebim_reload', String(Date.now()));
  window.location.reload();
});

createRoot(document.getElementById('root')!).render(<App />);
