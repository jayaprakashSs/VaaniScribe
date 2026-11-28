import { AudioLines, Moon, Sun } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { Badge, Button } from './components/ui/Primitives';
import { ToastProvider } from './components/ui/Toast';
import { useHealthReadyQuery } from './features/history/api/transcriptions.api';
import { HistoryTable } from './features/history/components/HistoryTable';
import { LiveStudio } from './features/live-studio/components/LiveStudio';

function DashboardContent() {
  const healthQuery = useHealthReadyQuery();
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem('vaaniscribe-theme');
    if (saved === 'light' || saved === 'dark') return saved;
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('vaaniscribe-theme', theme);
  }, [theme]);

  const health = healthQuery.data;
  const serverSttAvailable = health ? health.sttProvider !== 'none' : true;
  const isReady = health?.database === 'connected';

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg-app)] text-[var(--text-primary)]">
      <header className="sticky top-0 z-20 bg-[var(--bg-surface)] border-b border-[var(--border-subtle)]">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div
              className="w-8 h-8 rounded-lg bg-[var(--brand-600)] text-white inline-flex items-center justify-center shrink-0"
              aria-hidden="true"
            >
              <AudioLines size={17} strokeWidth={2} />
            </div>
            <div className="flex items-baseline gap-2.5">
              <h1 className="m-0 text-[15px] font-semibold tracking-tight text-[var(--text-primary)]">
                VaaniScribe
              </h1>
              <span className="text-xs text-[var(--text-tertiary)] hidden sm:inline">
                Hindi &amp; English Voice Notes
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {health ? (
              <Badge tone={isReady ? 'success' : 'warning'}>
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    isReady ? 'bg-[var(--success-600)]' : 'bg-[var(--warning-600)]'
                  }`}
                />
                {isReady ? 'Ready' : 'Connecting'}
              </Badge>
            ) : null}

            <Button
              variant="ghost"
              size="sm"
              iconOnly
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
              onClick={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
            >
              {theme === 'dark' ? (
                <Sun size={16} strokeWidth={1.75} />
              ) : (
                <Moon size={16} strokeWidth={1.75} />
              )}
            </Button>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 lg:sticky lg:top-20">
            <LiveStudio serverSttAvailable={serverSttAvailable} />
          </div>
          <div className="lg:col-span-5">
            <HistoryTable serverTtsAvailable={Boolean(health?.ttsServerConfigured)} />
          </div>
        </div>
      </main>
    </div>
  );
}

export function App() {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <DashboardContent />
      </ToastProvider>
    </ErrorBoundary>
  );
}

export default App;
