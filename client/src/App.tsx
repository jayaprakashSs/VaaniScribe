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
    <div className="app-shell">
      <header className="app-header">
        <div className="app-header-inner">
          <div className="brand">
            <div className="brand-mark" aria-hidden="true">
              <AudioLines size={18} strokeWidth={2} />
            </div>
            <div>
              <h1 className="brand-title">VaaniScribe</h1>
              <p className="brand-subtitle">Live Hindi &amp; English Voice Notes</p>
            </div>
          </div>

          <div className="header-actions">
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

      <main className="app-main">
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
