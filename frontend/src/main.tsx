import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import './index.css';
import App from './App';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Data is considered fresh for 30 seconds — no refetch within that window
      staleTime: 30_000,
      // Keep cached data for 5 minutes after the last subscriber unmounts
      gcTime: 5 * 60_000,
      // Only retry once on failure (API errors are usually real — don't spam)
      retry: 1,
      // Refetch when the user returns to the tab (catches stale data after idle)
      refetchOnWindowFocus: true,
    },
  },
});

const root = document.getElementById('root');
if (!root) throw new Error('Root element not found');

createRoot(root).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </StrictMode>,
);
