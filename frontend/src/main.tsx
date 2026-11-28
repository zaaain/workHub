import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import './styles/globals.css';

const rootEl = document.getElementById('root');
if (!rootEl) throw new Error('#root element missing');

/** Fail fast: an invalid env shows a clear message instead of a half-working app. */
function renderConfigError(error: unknown) {
  const box = document.createElement('pre');
  box.setAttribute('role', 'alert');
  box.style.cssText =
    'margin:2rem;padding:1rem;border:1px solid #dc2626;border-radius:8px;white-space:pre-wrap;font:14px ui-monospace,monospace;color:#991b1b;background:#fef2f2';
  box.textContent = error instanceof Error ? error.message : String(error);
  rootEl?.replaceChildren(box);
}

async function start() {
  try {
    await import('@shared/config/env');
  } catch (error) {
    renderConfigError(error);
    throw error;
  }

  await import('@i18n/index');

  // Statically replaced at build time, so mocks are dropped from builds with VITE_USE_MOCKS=false.
  if (import.meta.env.VITE_USE_MOCKS === 'true') {
    const { startMockWorker } = await import('./mocks/browser');
    await startMockWorker();
  }

  const { App } = await import('./app/App');
  if (!rootEl) return;
  createRoot(rootEl).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}

void start();
