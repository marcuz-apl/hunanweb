import { useState } from 'react';
import { Activity, Clock, Globe, History, MapPin, ShieldAlert, UserCheck, Users } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import type { VisitorLogStats, VisitorTopLocation } from '../lib/api';
import { formatVisitorDuration, VisitorsAdminPage } from './VisitorsAdminPage';
import { AuditLogPage, type AuditLogStats } from './AuditLogPage';

export function ActivityLogsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') === 'audit' ? 'audit' : 'visitors';
  const [visitorStats, setVisitorStats] = useState<VisitorLogStats | null>(null);
  const [topLocations, setTopLocations] = useState<VisitorTopLocation[]>([]);
  const [locationFilter, setLocationFilter] = useState('');
  const [auditStats, setAuditStats] = useState<AuditLogStats | null>(null);

  const setTab = (tab: 'visitors' | 'audit') => {
    setSearchParams({ tab }, { replace: true });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex shrink-0 rounded-xl border border-[#E5E0D8] bg-white p-1 shadow-2xs">
          <button
            type="button"
            onClick={() => setTab('visitors')}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === 'visitors'
                ? 'bg-[#C42026] text-white shadow-xs'
                : 'text-[#5E5952] hover:bg-[#FAF8F5] hover:text-[#181715]'
            }`}
          >
            <Globe className="h-3.5 w-3.5" />
            Visitor Log
          </button>
          <button
            type="button"
            onClick={() => setTab('audit')}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === 'audit'
                ? 'bg-[#C42026] text-white shadow-xs'
                : 'text-[#5E5952] hover:bg-[#FAF8F5] hover:text-[#181715]'
            }`}
          >
            <History className="h-3.5 w-3.5" />
            Audit Log
          </button>
        </div>

        {activeTab === 'visitors' && (
          <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
            {topLocations.length > 0 && (() => {
              const matchedLoc = topLocations.find((loc) => {
                const fv = loc.region && loc.region !== 'LAN' ? loc.region : loc.country;
                return fv.toLowerCase() === locationFilter.trim().toLowerCase();
              });
              const canonicalVal = matchedLoc
                ? matchedLoc.region && matchedLoc.region !== 'LAN'
                  ? matchedLoc.region
                  : matchedLoc.country
                : '';
              return (
              <select
                aria-label="Filter by top visitor location"
                value={canonicalVal}
                onChange={(e) => setLocationFilter(e.target.value)}
                className={`rounded-xl border px-3 py-1.5 text-xs font-medium shadow-2xs cursor-pointer focus:outline-none ${
                  locationFilter.trim()
                    ? 'border-[#C42026] bg-[#FDF2F2] text-[#C42026]'
                    : 'border-[#E5E0D8] bg-white text-[#3A3733] hover:border-[#181715]'
                }`}
              >
                <option value="">Top Locations ({topLocations.length})</option>
                {topLocations.map((loc) => {
                  const filterVal = loc.region && loc.region !== 'LAN' ? loc.region : loc.country;
                  const label =
                    loc.region && loc.region !== loc.country ? `${loc.country} · ${loc.region}` : loc.country;
                  return (
                    <option key={`${loc.country}|${loc.region}`} value={filterVal}>
                      {label} — {loc.visits} ({loc.percent}%)
                    </option>
                  );
                })}
              </select>
              );
            })()}

            {visitorStats &&
              [
                { label: 'Visits', val: String(visitorStats.totalVisits), icon: Users, accent: 'text-[#181715]' },
                { label: 'Countries', val: String(visitorStats.uniqueCountries), icon: Globe, accent: 'text-[#C42026]' },
                { label: 'Regions', val: String(visitorStats.uniqueRegions), icon: MapPin, accent: 'text-[#181715]' },
                {
                  label: 'Avg. Stay',
                  val: formatVisitorDuration(visitorStats.avgDurationSeconds),
                  icon: Clock,
                  accent: 'text-emerald-700',
                },
              ].map((card) => {
                const Icon = card.icon;
                return (
                  <div
                    key={card.label}
                    className="inline-flex items-center gap-2 rounded-xl border border-[#E5E0D8] bg-white px-3 py-1.5 shadow-2xs"
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0 text-[#8A8379]" />
                    <span className="text-[11px] font-medium text-[#6B655D]">{card.label}</span>
                    <span className={`font-editorial text-sm font-semibold leading-none tabular-nums ${card.accent}`}>
                      {card.val}
                    </span>
                  </div>
                );
              })}
          </div>
        )}

        {activeTab === 'audit' && auditStats && (
          <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
            {[
              { label: 'Events', val: String(auditStats.totalEvents), icon: Activity, accent: 'text-[#181715]' },
              { label: 'Last 24h', val: String(auditStats.last24h), icon: Clock, accent: 'text-emerald-700' },
              { label: 'Admins', val: String(auditStats.uniqueActors), icon: UserCheck, accent: 'text-[#0B4F8A]' },
              { label: 'Security / Del', val: String(auditStats.securityEvents), icon: ShieldAlert, accent: 'text-[#C42026]' },
            ].map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.label}
                  className="inline-flex items-center gap-2 rounded-xl border border-[#E5E0D8] bg-white px-3 py-1.5 shadow-2xs"
                >
                  <Icon className="h-3.5 w-3.5 shrink-0 text-[#8A8379]" />
                  <span className="text-[11px] font-medium text-[#6B655D]">{card.label}</span>
                  <span className={`font-editorial text-sm font-semibold leading-none tabular-nums ${card.accent}`}>
                    {card.val}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {activeTab === 'visitors' ? (
        <VisitorsAdminPage
          hideInlineStats
          hideInlineTopLocations
          locationFilter={locationFilter}
          onLocationFilterChange={setLocationFilter}
          onStatsChange={setVisitorStats}
          onTopLocationsChange={setTopLocations}
        />
      ) : (
        <AuditLogPage onStatsChange={setAuditStats} />
      )}
    </div>
  );
}
