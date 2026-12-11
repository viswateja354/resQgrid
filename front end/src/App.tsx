import { useEffect, useMemo, useState } from 'react';
import { LiveDashboardView } from './components/LiveDashboardView';
import { ReportEmergencyView } from './components/ReportEmergencyView';
import { AppView, TopNav } from './components/TopNav';
import { DispatchStatus, IncidentReport, INITIAL_INCIDENTS } from './types/emergency';

const STORAGE_INCIDENTS_KEY = 'resqgrid_incidents_v1';
const STORAGE_THEME_KEY = 'resqgrid_theme_v1';

export default function App() {
  const [activeView, setActiveView] = useState<AppView>('report');

  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_THEME_KEY) === 'dark';
    } catch {
      return false;
    }
  });

  const [incidents, setIncidents] = useState<IncidentReport[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_INCIDENTS_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    } catch {
      // Fallback to default dataset
    }
    return INITIAL_INCIDENTS;
  });

  const [selectedIncidentId, setSelectedIncidentId] = useState<string | null>(
    incidents[0]?.id ?? null
  );

  useEffect(() => {
    const html = document.documentElement;
    if (isDark) {
      html.classList.add('dark');
    } else {
      html.classList.remove('dark');
    }
    try {
      localStorage.setItem(STORAGE_THEME_KEY, isDark ? 'dark' : 'light');
    } catch {
      // Ignore storage quota issues
    }
  }, [isDark]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_INCIDENTS_KEY, JSON.stringify(incidents));
    } catch {
      // Ignore storage quota issues
    }
  }, [incidents]);

  const activeIncidentCount = useMemo(
    () => incidents.filter((inc) => inc.status !== 'Resolved').length,
    [incidents]
  );

  const handleSubmitIncident = (newIncident: IncidentReport) => {
    setIncidents((prev) => [newIncident, ...prev]);
    setSelectedIncidentId(newIncident.id);
    setActiveView('dashboard');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleUpdateStatus = (id: string, status: DispatchStatus) => {
    setIncidents((prev) =>
      prev.map((inc) => {
        if (inc.id !== id) return inc;
        return {
          ...inc,
          status,
          etaMinutes: status === 'On Scene' || status === 'Resolved' ? 0 : inc.etaMinutes || 5,
          assignedUnits:
            status === 'Dispatched' && inc.assignedUnits.length === 0
              ? inc.services.slice(0, 2)
              : inc.assignedUnits,
        };
      })
    );
  };

  const handleToggleUnit = (id: string, unit: string) => {
    setIncidents((prev) =>
      prev.map((inc) => {
        if (inc.id !== id) return inc;
        const exists = inc.assignedUnits.includes(unit);
        const nextUnits = exists
          ? inc.assignedUnits.filter((u) => u !== unit)
          : [...inc.assignedUnits, unit];
        return {
          ...inc,
          assignedUnits: nextUnits,
          status:
            nextUnits.length > 0 && inc.status === 'Reported' ? 'Dispatched' : inc.status,
        };
      })
    );
  };

  return (
    <div className="min-h-screen flex flex-col bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface transition-colors duration-state-change ease-state-change">
      <TopNav
        activeView={activeView}
        onNavigate={setActiveView}
        activeIncidentCount={activeIncidentCount}
        isDark={isDark}
        onToggleTheme={() => setIsDark((prev) => !prev)}
      />

      <main className="max-w-[1440px] w-full mx-auto px-gutter-lg sm:px-gutter-xl py-gutter-xl flex-1">
        {activeView === 'report' ? (
          <ReportEmergencyView onSubmitIncident={handleSubmitIncident} />
        ) : (
          <LiveDashboardView
            incidents={incidents}
            selectedIncidentId={selectedIncidentId}
            onSelectIncident={setSelectedIncidentId}
            onUpdateStatus={handleUpdateStatus}
            onToggleUnit={handleToggleUnit}
            onNewReport={() => setActiveView('report')}
          />
        )}
      </main>
    </div>
  );
}
