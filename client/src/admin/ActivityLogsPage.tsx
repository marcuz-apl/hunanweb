import { Globe, History } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { VisitorsAdminPage } from './VisitorsAdminPage';
import { AuditLogPage } from './AuditLogPage';

export function ActivityLogsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') === 'audit' ? 'audit' : 'visitors';

  const setTab = (tab: 'visitors' | 'audit') => {
    setSearchParams({ tab }, { replace: true });
  };

  return (
    <div className="space-y-5">
      <div className="inline-flex rounded-xl border border-[#E5E0D8] bg-white p-1 shadow-2xs">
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

      {activeTab === 'visitors' ? <VisitorsAdminPage /> : <AuditLogPage />}
    </div>
  );
}
