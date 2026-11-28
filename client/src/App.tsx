import { AudioLines, Moon, Sun } from 'lucide-react';
import { useEffect, useState } from 'react';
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
    <div className="min-h-screen flex flex-col">
      <header className="sticky top-0 z-20 bg-[var(--bg-surface)] border-b border-[var(--border-subtle)]">
        <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div
              className="w-8 h-8 rounded-md bg-[var(--brand-600)] text-white inline-flex items-center justify-center shrink-0"
              aria-hidden="true"
            >
              <AudioLines size={18} strokeWidth={2} />
            </div>
            <div>
              <h1 className="m-0 text-base font-semibold tracking-tight leading-tight">
                VaaniScribe
              </h1>
              <p className="m-0 text-xs" style={{ color: 'var(--text-secondary)' }}>
                Live Hindi &amp; English Voice Notes
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {health ? (
              <Badge tone={isReady ? 'success' : 'warning'}>
                {isReady ? 'Ready' : 'Connecting'}
              </Badge>
            ) : null}

            <Button
              variant="secondary"
              size="sm"
              iconOnly
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
              onClick={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
            >
              {theme === 'dark' ? (
                <Sun size={15} strokeWidth={1.75} />
              ) : (
                <Moon size={15} strokeWidth={1.75} />
              )}
            </Button>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-[1320px] mx-auto p-4 sm:p-6 flex flex-col gap-6">
        <LiveStudio serverSttAvailable={serverSttAvailable} />
        <HistoryTable serverTtsAvailable={Boolean(health?.ttsServerConfigured)} />
      </main>
    </div>
  );
}

export function App() {
  return (
    <ToastProvider>
      <DashboardContent />
    </ToastProvider>
  );
}
export default App;
