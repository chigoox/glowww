import '@/app/fonts/fonts.css';
import { livePageOf } from '@/lib/livePage';
import FullPageLater from './FullPageLater';
import PageView, { canDraw } from './PageView';

// A page of somebody's website, for whoever opened it. `nodes` come from `forVisitors`, and
// `base` is what every address on the site starts with.
export default function SitePage({ nodes, site, pages, pageId, base, at }) {
  if (!nodes || Object.keys(nodes).length === 1) {
    return (
      <main className="site-canvas grid min-h-screen place-content-center gap-2 p-6 text-center">
        <h1 className="text-xl font-semibold">{site.name}</h1>
        <p>There’s nothing here yet.</p>
      </main>
    );
  }
  if (!canDraw(nodes)) return <FullPageLater nodes={nodes} site={site} pages={pages} pageId={pageId} at={at} />;
  return (
    <div className="site-canvas min-h-screen">
      <PageView nodes={nodes} site={{ pages, siteName: site.name, base, at }} livePage={livePageOf(site, pageId)} />
    </div>
  );
}
