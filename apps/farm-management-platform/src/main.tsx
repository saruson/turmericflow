import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App';
import { ErrorBoundary } from 'react-error-boundary';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 30_000,
    },
  },
});

function RuntimeErrorFallback(props: { error: Error }) {
  return (
    <div className="fixed inset-0 grid place-items-center bg-background p-4">
      <div className="relative w-full max-w-xl rounded-3xl border-t-4 border-t-red-500 bg-card p-5 shadow-lg">
        <h3 className="mb-2 flex items-center gap-2 font-semibold text-foreground">
          Issue rendering TurmericFlow
        </h3>
        <p className="mb-4 text-sm text-muted-foreground">
          Something went wrong while loading this screen. Please reload the app.
        </p>

        <pre className="overflow-auto rounded-xl border-l-4 border-red-500 bg-red-50 p-4 font-mono text-xs text-red-900">
          {props.error.message}
        </pre>
        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={() => location.reload()}
            className="flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition hover:opacity-90"
          >
            Reload
          </button>
        </div>
      </div>
    </div>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary fallbackRender={(props) => <RuntimeErrorFallback error={props.error} />}>
      <QueryClientProvider client={queryClient}>
        <App />
      </QueryClientProvider>
    </ErrorBoundary>
  </StrictMode>,
);
