import '@fontsource-variable/plus-jakarta-sans';
import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import './styles/themes.css';
import './styles/base.css';
import './styles/components.css';
import './styles/gloss.css';
import './styles/premium.css';
import './styles/dark.css';
import './styles/workspace.css';
import './styles/detail.css';
import './styles/pro.css';
import './styles/console.css';
import './styles/viewer.css';
import './styles/savebar.css';
import './styles/nav.css';
import './styles/density.css';
import { ThemeProvider } from './core/theme';
import { AuthProvider } from './core/auth';
import { ToastProvider } from './components/Toast';
import { ImageViewerHost } from './components/ImageViewer';
import { ConfirmProvider } from './components/ConfirmDialog';
import App from './App';

// Clean URLs (no #). The host must send every path to index.html, see README "Hosting".
ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ThemeProvider>
      <ToastProvider>
        <ConfirmProvider>
          <AuthProvider>
            <BrowserRouter><App /></BrowserRouter>
            <ImageViewerHost />
          </AuthProvider>
        </ConfirmProvider>
      </ToastProvider>
    </ThemeProvider>
  </React.StrictMode>,
);
