import { Button } from '@components/ui/button';
import LeadsInquiriesWorkspaceV2, { type LeadsWorkspaceView as OnlineView } from './LeadsInquiriesWorkspaceV2';
import OfflineSchoolLeadsWorkspace from './OfflineSchoolLeadsWorkspace';

export type LeadsWorkspaceView = OnlineView | 'offline-schools';

export default function LeadsInquiriesWorkspace({view = 'leads', onViewChange}: {
  view?: LeadsWorkspaceView;
  onViewChange?: (view: LeadsWorkspaceView) => void;
}) {
  const offline = view === 'offline-schools';
  return <div className="space-y-4">
    <nav aria-label="Enquiry business type" className="flex flex-wrap gap-2 rounded-xl border bg-white p-3 dark:bg-slate-900">
      <Button type="button" variant={!offline ? 'default' : 'outline'} aria-pressed={!offline} onClick={() => onViewChange?.('leads')}>Online enquiries</Button>
      <Button type="button" variant={offline ? 'default' : 'outline'} aria-pressed={offline} onClick={() => onViewChange?.('offline-schools')}>Offline school enquiries</Button>
    </nav>
    {offline ? <OfflineSchoolLeadsWorkspace /> : <LeadsInquiriesWorkspaceV2 view={view} onViewChange={onViewChange}/>}
  </div>;
}
