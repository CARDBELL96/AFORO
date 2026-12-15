import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { StoreProvider } from './lib/store';
import { SessionProvider } from './lib/identity/session';
import './styles/index.css';
import './styles/readiness.css';

const root = document.getElementById('root');
if (!root) throw new Error('Falta el elemento #root');

createRoot(root).render(
  <StrictMode>
    <SessionProvider><StoreProvider>
      <App />
    </StoreProvider></SessionProvider>
  </StrictMode>,
);
