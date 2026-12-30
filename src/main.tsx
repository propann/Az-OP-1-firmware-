import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './App';
import { installLineInputBridge } from './audio/lineInput';
import { isDesktop } from './desktop/api';
import './index.css';

// Le processus principal mesure l'entrée ligne sans ouvrir de fenêtre : il lui faut exactement
// le code de capture de l'application, pas une copie qui dériverait.
if (isDesktop()) installLineInputBridge();

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
