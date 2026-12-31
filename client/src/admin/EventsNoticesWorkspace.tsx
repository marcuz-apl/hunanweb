import { Megaphone, Vote } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { AnnouncementsAdminPage } from './AnnouncementsAdminPage';
import { PollsAdminPage } from './PollsAdminPage';

export function EventsNoticesWorkspace({
  isAdmin = true,
  canManageRsvps = true,
}: {
  isAdmin?: boolean;
  canManageRsvps?: boolean;
}) {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') === 'polls' ? 'polls' : 'events';

  const setTab = (tab: 'events' | 'polls') => {
    setSearchParams({ tab }, { replace: true });
  };

  return (
    <div className="space-y-5">
      <div className="inline-flex rounded-xl border border-[#E5E0D8] bg-white p-1 shadow-2xs">
        <button
          type="button"
          onClick={() => setTab('events')}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
            activeTab === 'events'
              ? 'bg-[#C42026] text-white shadow-xs'
              : 'text-[#5E5952] hover:bg-[#FAF8F5] hover:text-[#181715]'
          }`}
        >
          <Megaphone className="h-3.5 w-3.5" />
          Events &amp; Notices
        </button>
        <button
          type="button"
          onClick={() => setTab('polls')}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
            activeTab === 'polls'
              ? 'bg-[#C42026] text-white shadow-xs'
              : 'text-[#5E5952] hover:bg-[#FAF8F5] hover:text-[#181715]'
          }`}
        >
          <Vote className="h-3.5 w-3.5" />
          Polls
        </button>
      </div>

      {activeTab === 'polls' ? (
        <PollsAdminPage isAdmin={isAdmin} />
      ) : (
        <AnnouncementsAdminPage isAdmin={isAdmin} canManageRsvps={canManageRsvps} />
      )}
    </div>
  );
}
