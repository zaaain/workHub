import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import './styles/globals.css';

const root = document.getElementById('root');
if (!root) throw new Error('#root element missing');

createRoot(root).render(
  <StrictMode>
    <p>WorkHub</p>
  </StrictMode>,
);
