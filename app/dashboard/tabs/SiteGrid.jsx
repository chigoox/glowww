import { Button } from 'antd';
import SiteTile from '../../Components/ui/SiteTile';

export default function SiteGrid({ sites, user, onCreate, ...actions }) {
  if (!sites.length) {
    return (
      <div className="rounded-xl border border-dashed border-line px-6 py-12 text-center">
        <p className="m-0 text-lg font-semibold text-ink">Make your first site</p>
        <p className="mx-auto mb-5 mt-1 max-w-md text-ink-soft">Give it a name and start editing. Nobody else sees it until you publish.</p>
        <Button type="primary" onClick={onCreate}>Create site</Button>
      </div>
    );
  }
  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,17rem),1fr))] gap-4">
      {sites.map((site) => <SiteTile key={site.id} site={site} user={user} {...actions} />)}
    </div>
  );
}
