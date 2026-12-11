import React, { useMemo, useState } from 'react';
import {
  ALL_DISPATCH_UNITS,
  DispatchStatus,
  EMERGENCY_CLASSES,
  EmergencyCategoryId,
  IncidentReport,
  UrgencyLevel,
} from '../types/emergency';
import { LiveDashboardMap } from './LiveDashboardMap';

interface LiveDashboardViewProps {
  incidents: IncidentReport[];
  selectedIncidentId: string | null;
  onSelectIncident: (id: string) => void;
  onUpdateStatus: (id: string, status: DispatchStatus) => void;
  onToggleUnit: (id: string, unit: string) => void;
  onNewReport: () => void;
}

const STATUS_STEPS: DispatchStatus[] = [
  'Reported',
  'Dispatched',
  'En Route',
  'On Scene',
  'Resolved',
];

function getUrgencyBadgeClass(urgency: UrgencyLevel): string {
  switch (urgency) {
    case 'Critical':
      return 'bg-status-critical text-on-status-critical';
    case 'High':
      return 'bg-status-high text-on-status-high';
    default:
      return 'bg-status-moderate text-on-status-moderate';
  }
}

function getStatusBadgeClass(status: DispatchStatus): string {
  switch (status) {
    case 'Resolved':
      return 'bg-status-resolved text-on-status-resolved';
    case 'On Scene':
    case 'En Route':
      return 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary';
    case 'Dispatched':
      return 'bg-cat-flood text-on-cat-flood';
    default:
      return 'bg-status-moderate text-on-status-moderate';
  }
}

function getCategoryBadgeClass(cat: EmergencyCategoryId): string {
  return (
    EMERGENCY_CLASSES.find((c) => c.id === cat)?.badgeClass ??
    'bg-cat-accident text-on-cat-accident'
  );
}

export const LiveDashboardView: React.FC<LiveDashboardViewProps> = ({
  incidents,
  selectedIncidentId,
  onSelectIncident,
  onUpdateStatus,
  onToggleUnit,
  onNewReport,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [urgencyFilter, setUrgencyFilter] = useState<'All' | UrgencyLevel | 'Resolved'>('All');
  const [categoryFilter, setCategoryFilter] = useState<'all' | EmergencyCategoryId>('all');

  const kpis = useMemo(() => {
    const active = incidents.filter((i) => i.status !== 'Resolved');
    const critical = active.filter((i) => i.urgency === 'Critical');
    const totalUnits = active.reduce((sum, i) => sum + i.assignedUnits.length, 0);
    const resolved = incidents.filter((i) => i.status === 'Resolved');
    return {
      activeCount: active.length,
      criticalCount: critical.length,
      totalUnits,
      resolvedCount: resolved.length,
    };
  }, [incidents]);

  const filteredIncidents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return incidents.filter((inc) => {
      if (urgencyFilter === 'Resolved') {
        if (inc.status !== 'Resolved') return false;
      } else if (urgencyFilter !== 'All') {
        if (inc.urgency !== urgencyFilter || inc.status === 'Resolved') return false;
      }

      if (categoryFilter !== 'all' && inc.primaryCategory !== categoryFilter) {
        return false;
      }

      if (q) {
        const haystack = `${inc.id} ${inc.title} ${inc.compositeLabel} ${inc.locationName} ${inc.description}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [incidents, searchQuery, urgencyFilter, categoryFilter]);

  const selectedIncident = useMemo(
    () =>
      filteredIncidents.find((i) => i.id === selectedIncidentId) ??
      filteredIncidents[0] ??
      null,
    [filteredIncidents, selectedIncidentId]
  );

  return (
    <div className="flex flex-col gap-gutter-xl">
      {/* KPI Summary Strip */}
      <section aria-label="Operational summary" className="grid grid-cols-2 lg:grid-cols-4 gap-gutter-lg">
        <div className="p-gutter-lg rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-xs">
          <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Active Emergencies
          </span>
          <div className="flex items-baseline justify-between gap-gutter-sm">
            <span className="font-headline text-display-lg text-light-on-surface dark:text-dark-on-surface tabular-nums">
              {kpis.activeCount}
            </span>
            <span className="font-label text-label-sm text-light-primary dark:text-dark-primary">
              Live Queue
            </span>
          </div>
        </div>

        <div className="p-gutter-lg rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-xs">
          <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Critical Priority
          </span>
          <div className="flex items-baseline justify-between gap-gutter-sm">
            <span className="font-headline text-display-lg text-status-critical tabular-nums">
              {kpis.criticalCount}
            </span>
            <span className="font-label text-label-sm text-status-critical">Immediate</span>
          </div>
        </div>

        <div className="p-gutter-lg rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-xs">
          <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Deployed Response Units
          </span>
          <div className="flex items-baseline justify-between gap-gutter-sm">
            <span className="font-headline text-display-lg text-light-primary dark:text-dark-primary tabular-nums">
              {kpis.totalUnits}
            </span>
            <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Multi-Agency
            </span>
          </div>
        </div>

        <div className="p-gutter-lg rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-xs">
          <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Resolved Incidents
          </span>
          <div className="flex items-baseline justify-between gap-gutter-sm">
            <span className="font-headline text-display-lg text-status-resolved tabular-nums">
              {kpis.resolvedCount}
            </span>
            <span className="font-label text-label-sm text-status-resolved">Cleared</span>
          </div>
        </div>
      </section>

      {/* Filter & Search Toolbar */}
      <section className="p-gutter-lg rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant flex flex-col lg:flex-row lg:items-center justify-between gap-gutter-md">
        <div className="flex flex-wrap items-center gap-gutter-md flex-1">
          <div className="relative flex-1 min-w-[220px]">
            <span
              aria-hidden="true"
              className="material-symbols-outlined absolute left-gutter-md top-1/2 -translate-y-1/2 text-light-outline text-title-md"
            >
              search
            </span>
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search ID, junction, or emergency details..."
              className="w-full pl-10 pr-gutter-md py-gutter-sm rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-body text-body-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-outline focus:outline-none focus:ring-2 focus:ring-light-primary"
            />
          </div>

          <div
            role="group"
            aria-label="Filter by urgency"
            className="flex flex-wrap items-center p-gutter-xs rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant gap-gutter-xs"
          >
            {(['All', 'Critical', 'High', 'Moderate', 'Resolved'] as const).map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => setUrgencyFilter(lvl)}
                className={`px-gutter-md py-gutter-xs rounded-sm font-label text-label-md transition-colors duration-state-change whitespace-nowrap ${
                  urgencyFilter === lvl
                    ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                    : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                }`}
              >
                {lvl}
              </button>
            ))}
          </div>

          <select
            aria-label="Filter by emergency category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as 'all' | EmergencyCategoryId)}
            className="px-gutter-md py-gutter-sm rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:ring-2 focus:ring-light-primary"
          >
            <option value="all">All Categories</option>
            {EMERGENCY_CLASSES.map((cls) => (
              <option key={cls.id} value={cls.id}>
                {cls.label}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={onNewReport}
          className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-sm rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary hover:bg-light-primary-container transition-colors duration-state-change whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
        >
          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
            add_alert
          </span>
          <span className="font-label text-label-md">Report New Emergency</span>
        </button>
      </section>

      {/* Main 12-Column Live Operational View */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-start">
        {/* LEFT 7 COLUMNS: LIVE MAP + SELECTED INCIDENT DISPATCH CONSOLE */}
        <section className="lg:col-span-7 flex flex-col gap-gutter-xl">
          <div className="p-gutter-xl rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-lg">
            <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
              <div className="flex flex-col gap-gutter-xs">
                <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface text-balance">
                  Live Incident Command Map
                </h1>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Select any pin or incident card to inspect AI triage and coordinate emergency units.
                </p>
              </div>
              <span className="font-mono text-mono-sm text-light-primary dark:text-dark-primary tabular-nums">
                {filteredIncidents.length} Visible
              </span>
            </div>

            <LiveDashboardMap
              incidents={filteredIncidents}
              selectedId={selectedIncident?.id ?? null}
              onSelectIncident={onSelectIncident}
            />

            {/* Category Color Legend */}
            <div className="flex flex-wrap items-center gap-gutter-md pt-gutter-xs">
              {EMERGENCY_CLASSES.map((cls) => (
                <span
                  key={cls.id}
                  className="inline-flex items-center gap-gutter-xs font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant"
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: cls.hexColor }}
                    aria-hidden="true"
                  />
                  <span>{cls.short}</span>
                </span>
              ))}
            </div>
          </div>

          {/* Selected Incident Dispatch Console */}
          {selectedIncident && (
            <div className="p-gutter-xl rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-lg">
              <div className="flex flex-wrap items-start justify-between gap-gutter-md">
                <div className="flex flex-col gap-gutter-xs">
                  <div className="flex flex-wrap items-center gap-gutter-sm">
                    <span className="font-mono text-mono-md text-light-primary dark:text-dark-primary tabular-nums">
                      {selectedIncident.id}
                    </span>
                    <span aria-hidden="true" className="text-light-outline">
                      ·
                    </span>
                    <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Reported {selectedIncident.reportedAt}
                    </span>
                    <span aria-hidden="true" className="text-light-outline">
                      ·
                    </span>
                    <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                      {selectedIncident.lat.toFixed(5)}° N, {selectedIncident.lng.toFixed(5)}° E (±
                      {selectedIncident.accuracyMeters}m)
                    </span>
                  </div>
                  <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                    {selectedIncident.locationName}
                  </h2>
                </div>

                <div className="flex flex-wrap items-center gap-gutter-sm">
                  <span
                    className={`px-gutter-md py-gutter-xs rounded-md font-label text-label-md ${getCategoryBadgeClass(
                      selectedIncident.primaryCategory
                    )}`}
                  >
                    {selectedIncident.compositeLabel}
                  </span>
                  <span
                    className={`px-gutter-md py-gutter-xs rounded-full font-label text-label-sm ${getUrgencyBadgeClass(
                      selectedIncident.urgency
                    )}`}
                  >
                    {selectedIncident.urgency} Priority
                  </span>
                </div>
              </div>

              <p className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface">
                {selectedIncident.description}
              </p>

              {/* Status Progression Bar */}
              <div className="p-gutter-lg rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-md">
                <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                  <span className="font-label text-label-sm uppercase tracking-wider text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Response Stage Control
                  </span>
                  <span
                    className={`px-gutter-md py-gutter-xs rounded-full font-label text-label-sm ${getStatusBadgeClass(
                      selectedIncident.status
                    )}`}
                  >
                    Current: {selectedIncident.status}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-gutter-sm">
                  {STATUS_STEPS.map((stage) => {
                    const active = selectedIncident.status === stage;
                    return (
                      <button
                        key={stage}
                        type="button"
                        onClick={() => onUpdateStatus(selectedIncident.id, stage)}
                        className={`px-gutter-md py-gutter-sm rounded-DEFAULT font-label text-label-md border transition-colors duration-state-change whitespace-nowrap ${
                          active
                            ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary border-light-primary dark:border-dark-primary'
                            : 'bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface border-light-outline-variant dark:border-dark-outline-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high'
                        }`}
                      >
                        {stage}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Multi-Agency Dispatch Unit Assignment */}
              <div className="p-gutter-lg rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-md">
                <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                  <span className="font-label text-label-sm uppercase tracking-wider text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Multi-Agency Units Assigned ({selectedIncident.assignedUnits.length})
                  </span>
                  <span className="font-mono text-mono-sm text-light-primary dark:text-dark-primary tabular-nums">
                    {selectedIncident.status === 'Resolved'
                      ? 'Incident Closed'
                      : selectedIncident.etaMinutes === 0
                        ? 'Units On Scene'
                        : `Nearest ETA: ${selectedIncident.etaMinutes} min`}
                  </span>
                </div>

                <div className="flex flex-wrap gap-gutter-sm">
                  {Array.from(
                    new Set([...selectedIncident.services, ...ALL_DISPATCH_UNITS])
                  )
                    .slice(0, 8)
                    .map((unit) => {
                      const assigned = selectedIncident.assignedUnits.includes(unit);
                      const recommended = selectedIncident.services.includes(unit);
                      return (
                        <button
                          key={unit}
                          type="button"
                          onClick={() => onToggleUnit(selectedIncident.id, unit)}
                          className={`inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-DEFAULT font-label text-label-md border transition-colors duration-state-change ${
                            assigned
                              ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary border-light-primary dark:border-dark-primary'
                              : 'bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface border-light-outline-variant dark:border-dark-outline-variant hover:border-light-primary'
                          }`}
                        >
                          <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                            {assigned ? 'check_circle' : 'add_circle'}
                          </span>
                          <span>{unit}</span>
                          {recommended && !assigned && (
                            <span className="font-label text-label-sm text-light-primary dark:text-dark-primary">
                              (AI)
                            </span>
                          )}
                        </button>
                      );
                    })}
                </div>
              </div>
            </div>
          )}
        </section>

        {/* RIGHT 5 COLUMNS: LIVE INCIDENT QUEUE */}
        <aside className="lg:col-span-5 p-gutter-xl rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-lg">
          <div className="flex items-center justify-between gap-gutter-sm">
            <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
              Dispatch Queue
            </h2>
            <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
              {filteredIncidents.length} of {incidents.length}
            </span>
          </div>

          {filteredIncidents.length === 0 ? (
            <div className="p-gutter-xl rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex flex-col items-center text-center gap-gutter-md">
              <span
                className="material-symbols-outlined text-display-lg text-light-outline"
                aria-hidden="true"
              >
                search_off
              </span>
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                  No matching emergencies
                </span>
                <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Adjust your urgency, category, or search filters to view queued incidents.
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setUrgencyFilter('All');
                  setCategoryFilter('all');
                }}
                className="px-gutter-lg py-gutter-sm rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-gutter-md">
              {filteredIncidents.map((inc) => {
                const isSelected = selectedIncident?.id === inc.id;
                return (
                  <article
                    key={inc.id}
                    className={`p-gutter-lg rounded-md border transition-colors duration-state-change flex flex-col gap-gutter-md ${
                      isSelected
                        ? 'bg-light-surface-container-low dark:bg-dark-surface-container border-light-primary dark:border-dark-primary ring-1 ring-light-primary dark:ring-dark-primary'
                        : 'bg-light-surface-container-low/60 dark:bg-dark-surface-container/60 border-light-outline-variant dark:border-dark-outline-variant hover:border-light-outline'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onSelectIncident(inc.id)}
                      className="text-left flex flex-col gap-gutter-sm focus-visible:outline-none"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                        <div className="flex items-center gap-gutter-sm">
                          <span className="font-mono text-mono-sm text-light-primary dark:text-dark-primary tabular-nums">
                            {inc.id}
                          </span>
                          <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            · {inc.reportedAt}
                          </span>
                        </div>
                        <span
                          className={`px-gutter-sm py-gutter-xs rounded-full font-label text-label-sm ${getUrgencyBadgeClass(
                            inc.urgency
                          )}`}
                        >
                          {inc.urgency}
                        </span>
                      </div>

                      <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                        {inc.locationName}
                      </h3>

                      <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant line-clamp-2">
                        {inc.description}
                      </p>

                      <div className="flex flex-wrap items-center gap-gutter-xs">
                        <span
                          className={`px-gutter-sm py-gutter-xs rounded-sm font-label text-label-sm ${getCategoryBadgeClass(
                            inc.primaryCategory
                          )}`}
                        >
                          {inc.compositeLabel}
                        </span>
                        <span
                          className={`px-gutter-sm py-gutter-xs rounded-sm font-label text-label-sm ${getStatusBadgeClass(
                            inc.status
                          )}`}
                        >
                          {inc.status}
                        </span>
                      </div>
                    </button>

                    <div className="flex flex-wrap items-center justify-between gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant">
                      <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                        {inc.assignedUnits.length} unit{inc.assignedUnits.length === 1 ? '' : 's'}
                      </span>

                      <div className="flex items-center gap-gutter-xs">
                        {inc.status === 'Reported' && (
                          <button
                            type="button"
                            onClick={() => onUpdateStatus(inc.id, 'Dispatched')}
                            className="px-gutter-md py-gutter-xs rounded-sm bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-sm hover:bg-light-primary-container"
                          >
                            Dispatch
                          </button>
                        )}
                        {inc.status !== 'Resolved' && (
                          <button
                            type="button"
                            onClick={() => onUpdateStatus(inc.id, 'Resolved')}
                            className="px-gutter-md py-gutter-xs rounded-sm bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface font-label text-label-sm hover:bg-light-surface-container"
                          >
                            Resolve
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
};
