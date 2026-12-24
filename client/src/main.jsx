import '@fontsource-variable/archivo/wdth.css';
import { QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { App } from './App.jsx';
import { AuthProvider, ME_KEY } from './context/AuthContext.jsx';
import { ToastProvider } from './context/ToastContext.jsx';
import { startTheme } from './lib/theme.js';
import './styles.css';

startTheme();

const queryClient = new QueryClient({
  // If any request says the session has ended, go back to the sign-in page.
  queryCache: new QueryCache({
    onError: (err) => err.status === 401 && queryClient.setQueryData(ME_KEY, { user: null }),
  }),
  defaultOptions: {
    // Retrying helps with a dropped connection, not with an answer like "not allowed".
    queries: { retry: (count, err) => count < 2 && !(err.status >= 400 && err.status < 500) },
  },
});

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <ToastProvider>
          <AuthProvider><App /></AuthProvider>
        </ToastProvider>
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);
