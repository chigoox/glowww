// Puts the tab in the address, so a refresh or a shared link opens the same one.
export default function noteTab(tab) {
  const address = new URL(window.location.href);
  address.search = '';
  if (tab !== 'overview') address.searchParams.set('tab', tab);
  window.history.replaceState(window.history.state, '', address);
}
