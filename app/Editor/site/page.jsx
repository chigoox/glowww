'use client';

import React, { useState, useEffect, useRef, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { useAuth } from '../../../contexts/AuthContext';
import { getSite, updateSite } from '../../../lib/sites';
import { Alert, Button, Dropdown, Skeleton, Spin, Tooltip, message } from 'antd';
import {
  ArrowLeftOutlined, BoxPlotOutlined, CheckOutlined, DragOutlined, EditOutlined, ExportOutlined, EyeOutlined, FileTextOutlined,
  FormatPainterOutlined, HeatMapOutlined, HistoryOutlined, ImportOutlined, LayoutOutlined, MinusOutlined, RedoOutlined,
  SaveOutlined, SelectOutlined, SettingOutlined, SlidersOutlined, UndoOutlined
} from '@ant-design/icons';

// Import existing editor components
import { Toolbox } from '../../Components/editor/ToolBox';
import { Editor, Frame, useEditor } from "@craftjs/core";
import { Box } from '../../Components/user/Layout/Box';
import { StyleMenu } from '../../Components/editor/StyleMenu';
import SiteCanvas from '../../Components/theme/SiteCanvas';
import { FlexBox } from '../../Components/user/Layout/FlexBox';
import { Text } from '../../Components/user/Text/Text';
import { GridBox } from '../../Components/user/Layout/GridBox';
import { Image } from '../../Components/user/Media/Image';
import { Button as CraftButton } from '../../Components/user/Interactive/Button';
import { Link } from '../../Components/user/Interactive/Link';
import { Paragraph } from '../../Components/user/Text/Paragraph';
import { Video } from '../../Components/user/Media/Video';
import { ShopFlexBox, ShopImage, ShopText } from '../../Components/user/Advanced/ShopFlexBox';
import { FormInput } from '../../Components/user/Input';
import EditorLayers from '../../Components/editor/EditorLayers';
import { Form, FormInputDropArea } from '../../Components/user/Advanced/Form';
import { Carousel } from '../../Components/user/Media/Carousel';
import { NavBar, NavItem } from '../../Components/user/Nav/NavBar';
import { Root } from '../../Components/core/Root';
import { MultiSelectProvider } from '../../Components/utils/context/MultiSelectContext';
import { SelectDropProvider, useSelectDrop } from '../../Components/utils/context/SelectDropContext';
import EditorSettingsModal from '../../Components/ui/EditorSettingsModal';
import { useDropPositionCorrection } from '../../Components/utils/drag-drop/useDropPositionCorrection';
import { useContainerSwitchingFeedback } from '../../Components/utils/drag-drop/useContainerSwitchingFeedback';
import SnapGridControls from '../../Components/utils/grid/SnapGridControls';
import PageMenu from '../../Components/editor/PageMenu';
import ReplacePage from '../../Components/editor/ReplacePage';
import SaveTemplate from '../../Components/editor/SaveTemplate';
import TopPropsManager from '../../Components/editor/TopPropsManager';
import useOpenPage from './useOpenPage';
import { planFor } from '@/lib/dashboard';
import { editorPage } from '@/lib/editorPage';
import { downloadPage } from '@/lib/pageFile';
import { pageKey } from '@/lib/pageList';
import { shortcut } from '@/lib/shortcuts';
import { sitePath } from '@/lib/siteAddress';

const time = (when) => new Date(when).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

const Tool = ({ label, ...button }) => (
  <Tooltip title={label}><Button size="large" className="h-11! w-11! shrink-0" aria-label={label} {...button} /></Tooltip>
);
const Gap = () => <span aria-hidden="true" className="mx-1 h-6 w-px shrink-0 bg-line" />;

function SaveState({ site, opening, save }) {
  const kept = { saving: 'Saving…', saved: `Saved ${time(save.at)}`, failed: 'Not saved' }[save.state];
  return (
    <div className="text-xs text-ink-soft" aria-live="polite">
      <span>{site.isPublished ? 'Published' : 'Not published'}</span>
      {!opening && kept && <span className={`ml-3 ${save.state === 'failed' ? 'font-semibold text-bad' : ''}`}>{kept}</span>}
    </div>
  );
}

const PanelHead = ({ title, onClose }) => (
  <div className="flex items-center justify-between border-b border-line pl-3">
    <h2 className="mb-0! text-sm font-semibold text-ink">{title}</h2>
    <Button type="text" className="h-11! w-11!" aria-label={`Hide ${title.toLowerCase()}`} title={`Hide ${title.toLowerCase()}`} icon={<MinusOutlined />} onClick={onClose} />
  </div>
);

/** What to do when there's nothing picked to style. */
function Nudge() {
  const { picked } = useEditor((state) => ({ picked: state.events.selected?.size > 0 }));
  return picked ? null : <p className="mb-0! p-3 text-sm text-ink-soft">Pick something on the page to change how it looks.</p>;
}

const SiteEditorLayout = ({ siteId, siteData, onEdit }) => {
  const { user, userData } = useAuth();
  const [site, setSite] = useState(siteData);
  const [openMenuNodeId, setOpenMenuNodeId] = useState(null);
  const [activeDrawer, setActiveDrawer] = useState(null);
  const [useFigmaStyle, setUseFigmaStyle] = useState(true);
  // Wide screens have room for both side panels; on narrow ones they open over the page, one at a time.
  const [wide] = useState(() => window.innerWidth >= 1100);
  const [layersOpen, setLayersOpen] = useState(wide);
  const [stylesOpen, setStylesOpen] = useState(wide);
  const openLayers = () => { setLayersOpen(true); if (!wide) setStylesOpen(false); };
  const openStyles = () => { setStylesOpen(true); if (!wide) setLayersOpen(false); };
  const [replacing, setReplacing] = useState(false);
  const [savingTemplate, setSavingTemplate] = useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [propsModalOpen, setPropsModalOpen] = useState(false);
  const [publishing, setPublishing] = useState(false);

  const { enabled, query, actions, canUndo, canRedo } = useEditor((state, query) => ({
    enabled: state.options.enabled,
    canUndo: query.history.canUndo(),
    canRedo: query.history.canRedo()
  }));
  const { pages, page, shown, opening, problem, save, history, dismissProblem, open, add, rename, remove, edited, saveNow } = useOpenPage({ uid: user.uid, siteId, query, actions });
  onEdit.current = edited;
  const ready = Boolean(shown) && !opening;

  useDropPositionCorrection();
  useContainerSwitchingFeedback();

  // Other parts of the editor open the props manager this way.
  useEffect(() => {
    const show = () => setPropsModalOpen(true);
    window.addEventListener('open-props-manager', show);
    return () => window.removeEventListener('open-props-manager', show);
  }, []);

  const undo = () => query.history.canUndo() && actions.history.undo();
  const redo = () => query.history.canRedo() && actions.history.redo();

  // One entry in the list can be several steps for the editor, so go by the page itself.
  const goTo = (at) => {
    const wanted = history.entries[at].page;
    const there = () => query.serialize() === wanted;
    const back = () => { while (!there() && query.history.canUndo()) actions.history.undo(); };
    const forward = () => { while (!there() && query.history.canRedo()) actions.history.redo(); };
    (at < history.at ? [back, forward] : [forward, back]).forEach((go) => go());
  };

  const saveIt = async () => {
    // Text being typed only reaches the page once its box is left.
    document.activeElement?.blur?.();
    if (await saveNow()) message.success({ content: 'Saved', key: 'save' });
  };

  useEffect(() => {
    if (!ready) return undefined;
    const press = (event) => {
      const wanted = { undo, redo, save: saveIt }[shortcut(event)];
      if (!wanted) return;
      event.preventDefault();
      wanted();
    };
    document.addEventListener('keydown', press);
    return () => document.removeEventListener('keydown', press);
  });

  const preview = async () => {
    // Opened first, because browsers block windows that open after a wait.
    const tab = window.open('', '_blank');
    if (await saveNow()) tab.location = sitePath(user.username, site, pageKey(page) === 'home' ? '' : pageKey(page));
    else tab.close();
  };

  const publish = async () => {
    setPublishing(true);
    try {
      const isPublished = !site.isPublished;
      if (isPublished && !(await saveNow())) return;
      await updateSite(user.uid, siteId, { isPublished, publishedAt: isPublished ? new Date() : null });
      setSite((before) => ({ ...before, isPublished }));
      message.success(isPublished ? 'Published. Your site is live.' : 'Unpublished. Only you can see your site now.');
    } catch (error) {
      console.error('Could not change whether the site is published', error);
      message.error('That didn’t work. Check your connection and try again.');
    } finally {
      setPublishing(false);
    }
  };

  const readPage = () => query.serialize();
  const replacePage = (text) => {
    try {
      actions.deserialize(JSON.stringify(editorPage(JSON.parse(text))));
    } catch (error) {
      console.error('Could not open that page', error);
      message.error({ content: 'That page uses blocks this editor does not have, so nothing was changed.', duration: 6 });
      return;
    }
    setReplacing(false);
    message.success({ content: 'Page replaced. Undo brings the old one back.', duration: 6 });
  };

  const historyMenu = {
    selectable: true,
    selectedKeys: history ? [String(history.at)] : [],
    className: 'max-h-80 overflow-y-auto',
    items: (history?.entries || []).map((entry, at) => ({
      key: String(at),
      icon: <CheckOutlined aria-hidden="true" className={at === history.at ? '' : 'invisible'} />,
      label: <span className={`flex min-w-56 justify-between gap-6 ${at > history.at ? 'opacity-60' : ''}`}><span>{entry.did}</span><span className="text-ink-soft">{time(entry.when)}</span></span>,
      onClick: () => goTo(at)
    })).reverse()
  };

  return (
    <div className="flex h-screen w-full flex-col">
      <div className="hidescroll relative z-40 overflow-x-auto border-b border-line bg-panel px-4 py-3">
        <div className="flex min-w-max items-center gap-2">
          <Tool label="Back to dashboard" type="text" icon={<ArrowLeftOutlined />} onClick={async () => { await saveNow(); window.location.href = '/dashboard'; }} />
          <div className="mr-2 min-w-36">
            <div className="max-w-56 truncate font-semibold text-ink">{site.name || 'Untitled site'}</div>
            <SaveState site={site} opening={opening} save={save} />
          </div>
          <PageMenu pages={pages} page={page} disabled={opening && !shown} onOpen={open} onAdd={add} onRename={rename} onRemove={remove} />

          <Gap />
          <Tool
            label={enabled ? 'Try the page' : 'Back to editing'} disabled={!ready}
            icon={enabled ? <EyeOutlined /> : <EditOutlined />} type={enabled ? 'default' : 'primary'}
            onClick={() => actions.setOptions((options) => { options.enabled = !enabled; })}
          />
          <Tool label="Undo (Ctrl+Z)" icon={<UndoOutlined />} disabled={!canUndo || !ready} onClick={undo} />
          <Tool label="Redo (Ctrl+Y)" icon={<RedoOutlined />} disabled={!canRedo || !ready} onClick={redo} />
          <Dropdown menu={historyMenu} placement="bottomLeft" trigger={['click']} disabled={!ready}>
            <Button size="large" className="h-11! w-11! shrink-0" title="Edit history" aria-label="Edit history" icon={<HistoryOutlined />} />
          </Dropdown>

          <Gap />
          <SnapGridControls />
          <Tool label="Editor settings" icon={<SettingOutlined />} disabled={!ready} onClick={() => setSettingsModalOpen(true)} />

          <Gap />
          <Tool label="Save now (Ctrl+S)" icon={<SaveOutlined />} disabled={!ready} loading={save.state === 'saving'} onClick={saveIt} />
          <Tool label="Replace this page" icon={<ImportOutlined />} disabled={!ready} onClick={() => setReplacing(true)} />
          <Dropdown
            menu={{
              items: [
                { key: 'template', icon: <LayoutOutlined />, label: 'Save as template', onClick: () => setSavingTemplate(true) },
                { key: 'file', icon: <FileTextOutlined />, label: 'Download page', onClick: () => downloadPage(readPage(), page?.name || 'page') }
              ]
            }}
            trigger={['click']} placement="bottomLeft" disabled={!ready}
          >
            <Button size="large" className="h-11! w-11! shrink-0" title="Save a copy" aria-label="Save a copy" icon={<ExportOutlined />} />
          </Dropdown>

          <Gap />
          <Tool label="Props manager" icon={<SlidersOutlined />} disabled={!ready} onClick={() => setPropsModalOpen(true)} />
          <Tool label="Switch style menu" icon={useFigmaStyle ? <HeatMapOutlined /> : <BoxPlotOutlined />} onClick={() => setUseFigmaStyle(!useFigmaStyle)} />

          <span className="flex-1" />
          <Button size="large" className="h-11!" disabled={!ready} onClick={preview}>Preview</Button>
          <Button size="large" className="h-11!" type={site.isPublished ? 'default' : 'primary'} loading={publishing} disabled={!ready} onClick={publish}>
            {site.isPublished ? 'Unpublish' : 'Publish'}
          </Button>
        </div>
      </div>

      {problem && <Alert banner type="error" message={problem.message} action={<Button onClick={problem.retry}>Try again</Button>} closable={Boolean(shown)} onClose={dismissProblem} />}
      {save.state === 'failed' && !opening && <Alert banner type="error" message={save.why} action={<Button onClick={saveNow}>Save now</Button>} />}

      {/* Main Editor Area */}
      <div className="relative flex-1 overflow-hidden">
        <div className={`relative isolate h-full overflow-auto bg-soft ${wide && enabled && layersOpen ? 'ml-68' : ''} ${wide && enabled && stylesOpen ? (useFigmaStyle ? 'mr-68' : 'mr-76') : ''}`}>
          {opening && (
            <div role="status" className="absolute inset-0 z-50 flex justify-center bg-panel/90 px-6 pt-24">
              <span className="sr-only">Opening the page</span>
              <div className="w-full max-w-3xl"><Skeleton active title paragraph={{ rows: 10 }} /></div>
            </div>
          )}
          <SiteCanvas className="h-full w-full max-w-none">
            {/* A Frame reads its page once, so each page opened gets a new one. */}
            {shown && <Frame key={shown.turn} data={shown.text} />}
          </SiteCanvas>
        </div>
        {/* Floating Left Sidebar - Toolbox & Layers */}
        {enabled && shown && (
          <>
            {layersOpen && (
              <section aria-label="Layers" className={`absolute left-2 top-2 ${wide ? 'bottom-2' : 'bottom-20'} z-30 flex w-64 flex-col overflow-hidden rounded-lg border border-line bg-panel`}>
                <PanelHead title="Layers" onClose={() => setLayersOpen(false)} />
                <div className="min-h-0 flex-1"><EditorLayers /></div>
              </section>
            )}
            {/* Toolbox always rendered (it handles its own fixed positioning) */}
            <Toolbox
              activeDrawer={activeDrawer}
              setActiveDrawer={setActiveDrawer}
              openMenuNodeId={openMenuNodeId}
              setOpenMenuNodeId={setOpenMenuNodeId}
            />
          </>
        )}

        {/* Floating Right Sidebar - Style Menu */}
        {enabled && shown && stylesOpen && (
          <section aria-label="Style" className={`absolute right-2 top-2 ${wide ? 'bottom-2' : 'bottom-20'} z-30 flex flex-col overflow-hidden rounded-lg border border-line bg-panel ${useFigmaStyle ? 'w-64' : 'w-72'}`}>
            <PanelHead title="Style" onClose={() => setStylesOpen(false)} />
            <div className="hidescroll min-h-0 flex-1 overflow-y-auto">
              <Nudge />
              <StyleMenu useFigmaStyle={useFigmaStyle} />
            </div>
          </section>
        )}
        {enabled && shown && !layersOpen && <Button size="large" className={`absolute! left-2 z-20 h-11! ${wide ? 'top-2' : 'bottom-20'}`} icon={<LayoutOutlined />} onClick={openLayers}>Layers</Button>}
        {enabled && shown && !stylesOpen && <Button size="large" className={`absolute! right-2 z-20 h-11! ${wide ? 'top-2' : 'bottom-20'}`} icon={<FormatPainterOutlined />} onClick={openStyles}>Style</Button>}
      </div>

      <ReplacePage open={replacing} onClose={() => setReplacing(false)} onPick={replacePage} plan={planFor(userData)} />
      <SaveTemplate open={savingTemplate} onClose={() => setSavingTemplate(false)} readPage={readPage} />
      <TopPropsManager open={propsModalOpen} onClose={() => setPropsModalOpen(false)} />
      <EditorSettingsModal visible={settingsModalOpen} onClose={() => setSettingsModalOpen(false)} />
    </div>
  );
};

// Main Site Editor Component
function SiteEditor() {
  const { user, loading: authLoading } = useAuth();
  const searchParams = useSearchParams();
  const siteId = searchParams.get('site');
  
  const [site, setSite] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const onEdit = useRef(() => {});

  // Load site data
  useEffect(() => {
    const loadSiteData = async () => {
      if (!user || !siteId) return;
      
      try {
        setLoading(true);
        
        // Get site metadata
        const siteData = await getSite(user.uid, siteId);
        if (!siteData) {
          setError('Site not found');
          return;
        }
        setSite(siteData);
        
      } catch (error) {
        console.error('Error loading site:', error);
        setError(error.message);
      } finally {
        setLoading(false);
      }
    };

    loadSiteData();
  }, [user?.uid, siteId]);

  // Loading state
  if (authLoading || loading) {
    return (
      <div style={{ textAlign: 'center', padding: '50px' }}>
        <Spin size="large" />
        <div style={{ marginTop: '20px' }}>Loading site editor...</div>
      </div>
    );
  }

  // Not authenticated
  if (!user) {
    return (
      <div style={{ textAlign: 'center', padding: '50px' }}>
        <Alert
          message="Authentication Required"
          description="Please sign in to edit your site."
          type="error"
          action={
            <Button type="primary" href="/Login">
              Sign In
            </Button>
          }
        />
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <div style={{ textAlign: 'center', padding: '50px' }}>
        <Alert
          message="Error Loading Site"
          description={error}
          type="error"
          action={
            <Button type="primary" href="/dashboard">
              Back to Dashboard
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <Editor
      onNodesChange={() => onEdit.current()}
      resolver={{
        Box, FlexBox, GridBox, Text, Image, CraftButton, Link, FormInputDropArea, Root,
        Paragraph, Video, ShopFlexBox, ShopText, ShopImage, FormInput, Form, Carousel, NavBar, NavItem
      }}
    > 
        <MultiSelectProvider>
          <SelectDropProvider>
            <SiteEditorLayout siteId={siteId} siteData={site} onEdit={onEdit} />
            {/* Desktop floating toggle for Select/Drop mode */}
            <SelectDropToggle />
          </SelectDropProvider>
        </MultiSelectProvider>
    </Editor>
  );
}

// Wrap the SiteEditor component in Suspense boundary
export default function SiteEditorPage() {
  return (
    <Suspense fallback={
      <div style={{ 
        display: 'flex', 
        justifyContent: 'center', 
        alignItems: 'center', 
        minHeight: '100vh' 
      }}>
        <Spin size="large" />
      </div>
    }>
      <SiteEditor />
    </Suspense>
  );
}

// Floating desktop toggle button component
function SelectDropToggle() {
  try {
    const { selectDropMode, setSelectDropMode, isMobile } = useSelectDrop();
    const [style, setStyle] = React.useState({ left: 16, top: null, size: 40, ready: false });

    React.useEffect(() => {
      if (isMobile) return;
      let attempts = 0;
      const gap = 8;
      const measure = () => {
        const toolbox = document.querySelector('[data-editor-toolbox-floating]');
        if (toolbox) {
          const rect = toolbox.getBoundingClientRect();
          const size = Math.max(28, Math.round(rect.height * 0.6));
            setStyle({
              left: Math.round(rect.left - size - gap),
              top: Math.round(rect.top + (rect.height / 2) - (size / 2)),
              size,
              ready: true
            });
        } else if (attempts < 25) {
          attempts++;
          setTimeout(measure, 120);
        }
      };
      measure();
      window.addEventListener('resize', measure);
      return () => window.removeEventListener('resize', measure);
    }, [isMobile]);

    if (isMobile) return null;
    const commonStyle = style.top != null ? {
      position: 'fixed', left: style.left, top: style.top,
      width: style.size, height: style.size, borderRadius: style.size / 2, zIndex: 60
    } : {
      position: 'fixed', left: style.left, bottom: 96,
      width: style.size, height: style.size, borderRadius: style.size / 2, zIndex: 60
    };

    return (
      <button
        onClick={() => setSelectDropMode(!selectDropMode)}
        aria-label={selectDropMode ? 'Disable tap to place mode' : 'Enable tap to place mode'}
        style={commonStyle}
        className={`shadow-lg flex items-center justify-center border transition-all text-[11px] font-medium ${selectDropMode ? 'bg-accent text-white border-accent' : 'bg-panel text-ink-soft border-line hover:bg-sunken'}`}
        title="Toggle Select & Drop Mode"
      >
        {selectDropMode ? <SelectOutlined className="text-base" /> : <DragOutlined className="text-base" />}
      </button>
    );
  } catch { return null; }
}
