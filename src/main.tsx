import { TonConnectUIProvider } from '@tonconnect/ui-react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

const apiBase = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
const manifestUrl =
  typeof window !== 'undefined'
    ? `${apiBase || window.location.origin}/tonconnect-manifest.json`
    : '/tonconnect-manifest.json';

createRoot(document.getElementById('root')!).render(
  <TonConnectUIProvider manifestUrl={manifestUrl}>
    <App />
  </TonConnectUIProvider>
);
