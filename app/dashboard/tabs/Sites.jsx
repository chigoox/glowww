import { Button } from 'antd';
import SiteGrid from './SiteGrid';

export default function Sites({ sites, user, plan, atLimit, onCreate, onSeePlans, actions }) {
  const live = sites.filter((site) => site.isPublished).length;
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="m-0 text-ink-soft">
          {plan.maxSites === -1 ? `${sites.length} ${sites.length === 1 ? 'site' : 'sites'}, ${live} live` : `${sites.length} of ${plan.maxSites} on your plan, ${live} live`}
        </p>
        <div className="flex gap-2">
          {atLimit && <Button onClick={onSeePlans}>See plans</Button>}
          <Button type="primary" onClick={onCreate}>Create site</Button>
        </div>
      </div>
      <SiteGrid sites={sites} user={user} onCreate={onCreate} {...actions} />
    </div>
  );
}
