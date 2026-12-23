'use client';
import { useState } from 'react';
import { Avatar, Badge, Button, Drawer, Layout, Menu } from 'antd';
import { AppstoreOutlined, BarChartOutlined, CloudServerOutlined, GlobalOutlined, HomeOutlined, InboxOutlined, LogoutOutlined, MailOutlined, MenuOutlined, ShoppingOutlined, SwapOutlined, TeamOutlined, UserOutlined, WalletOutlined } from '@ant-design/icons';
import BrandMark from '../Components/theme/BrandMark';
import useIsMobile from '../Hooks/useIsMobile';
import { TABS } from '@/lib/dashboard';

const ICONS = {
  overview: <HomeOutlined />,
  sites: <GlobalOutlined />,
  messages: <InboxOutlined />,
  templates: <AppstoreOutlined />,
  analytics: <BarChartOutlined />,
  emails: <MailOutlined />,
  payments: <WalletOutlined />,
  ecommerce: <ShoppingOutlined />,
  people: <TeamOutlined />,
  services: <CloudServerOutlined />
};

const withCount = (label, waiting) => (
  waiting ? <span className="flex items-center justify-between gap-2">{label}<span><Badge count={waiting} aria-hidden="true" /><span className="sr-only">, {waiting} new</span></span></span> : label
);

function SideMenu({ name, tabs, tab, counts = {}, onOpen, elsewhere, person, role, onAccount, onSignOut }) {
  const who = (
    <span className="flex min-w-0 items-center gap-2">
      <Avatar size={36} src={person.photo} icon={<UserOutlined />} className="shrink-0" alt="" />
      <span className="min-w-0 text-left font-normal">
        <span className="block truncate font-semibold text-ink">{person.name || person.email}</span>
        <span className="block truncate text-sm text-ink-faint">{role}</span>
      </span>
    </span>
  );
  return (
    <div className="flex h-full flex-col">
      <div className="px-5 py-4"><BrandMark /></div>
      <nav aria-label={name} className="flex-1 overflow-y-auto">
        <Menu
          mode="inline"
          selectedKeys={[tab]}
          onClick={({ key }) => onOpen(key)}
          items={tabs.map(({ key, label }) => ({ key, label: withCount(label, counts[key]), title: label, icon: ICONS[key] }))}
          style={{ border: 'none' }}
        />
      </nav>
      <div className="flex flex-col gap-1 border-t border-line p-3">
        {elsewhere && <Button type="text" icon={<SwapOutlined />} href={elsewhere.href} style={{ justifyContent: 'flex-start' }}>{elsewhere.label}</Button>}
        {onAccount
          ? <Button type="text" onClick={onAccount} style={{ height: 'auto', padding: '8px', justifyContent: 'flex-start' }}>{who}</Button>
          : <div className="p-2">{who}</div>}
        <Button type="text" icon={<LogoutOutlined />} onClick={onSignOut} style={{ justifyContent: 'flex-start' }}>Sign out</Button>
      </div>
    </div>
  );
}

// The menu and header around a set of tabs. `counts` is how many new things wait on each
// tab, by its key. `elsewhere` is { label, href } for the way
// between somebody's own dashboard and the platform admin.
export default function Frame({ name = 'Dashboard', tabs = TABS, tab, onOpen, children, ...account }) {
  const isMobile = useIsMobile();
  const [menuOpen, setMenuOpen] = useState(false);
  // On a phone the menu covers the page, so whatever is chosen also closes it.
  const closing = (act) => (...args) => { setMenuOpen(false); act(...args); };

  return (
    <Layout style={{ minHeight: '100dvh' }}>
      {isMobile ? (
        <Drawer placement="left" width={288} open={menuOpen} onClose={() => setMenuOpen(false)} title="Menu" styles={{ body: { padding: 0 } }}>
          <SideMenu name={name} tabs={tabs} tab={tab} {...account} onOpen={closing(onOpen)} onAccount={account.onAccount && closing(account.onAccount)} />
        </Drawer>
      ) : (
        <Layout.Sider width={248} style={{ position: 'sticky', top: 0, height: '100dvh', borderRight: '1px solid var(--border-color)' }}>
          <SideMenu name={name} tabs={tabs} tab={tab} onOpen={onOpen} {...account} />
        </Layout.Sider>
      )}
      <Layout>
        <Layout.Header style={{ padding: isMobile ? '0 12px' : '0 32px', display: 'flex', alignItems: 'center', gap: 8, borderBottom: '1px solid var(--border-color)' }}>
          {isMobile && <Button type="text" size="large" icon={<MenuOutlined />} aria-label="Open the menu" onClick={() => setMenuOpen(true)} />}
          <h1 className="m-0 text-xl font-semibold text-ink">{tabs.find(({ key }) => key === tab).label}</h1>
        </Layout.Header>
        <Layout.Content style={{ padding: isMobile ? '20px 16px 48px' : '32px 32px 64px' }}>{children}</Layout.Content>
      </Layout>
    </Layout>
  );
}
