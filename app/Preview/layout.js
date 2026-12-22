import SiteCanvas from '../Components/theme/SiteCanvas';

export default function PreviewLayout({ children }) {
  return <SiteCanvas className="min-h-screen">{children}</SiteCanvas>;
}
