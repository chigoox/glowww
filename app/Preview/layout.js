import AppProviders from '../Components/AppProviders';
import SiteCanvas from '../Components/theme/SiteCanvas';

export default function PreviewLayout({ children }) {
  return <AppProviders><SiteCanvas className="min-h-screen">{children}</SiteCanvas></AppProviders>;
}
