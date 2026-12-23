'use client';

import React, { useCallback, useState, useEffect, useMemo, useRef, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '../../../contexts/AuthContext';
import { getSite } from '../../../lib/sites';
import { Alert, Button, Dropdown, Skeleton, Tooltip, message } from 'antd';
import {
  ArrowLeftOutlined, CheckOutlined, DragOutlined, EditOutlined, ExportOutlined, EyeOutlined, FileTextOutlined,
  FormatPainterOutlined, HistoryOutlined, ImportOutlined, LayoutOutlined, MinusOutlined, MoreOutlined, RedoOutlined,
  SaveOutlined, SelectOutlined, SettingOutlined, SlidersOutlined, StopOutlined, UndoOutlined
} from '@ant-design/icons';

// Import existing editor components
import { Toolbox } from '../../Components/editor/ToolBox';
import { Editor, Frame, useEditor } from "@craftjs/core";
import { blocks } from '../../Components/user/blocks';
import AskForChange from '@/app/Components/editor/AskForChange';
import StylePanel from '../../Components/editor/StylePanel';
import SiteCanvas from '../../Components/theme/SiteCanvas';
import EditorLayers from '../../Components/editor/EditorLayers';
import { MultiSelectProvider } from '../../Components/utils/context/MultiSelectContext';
import { SelectDropProvider, useSelectDrop } from '../../Components/utils/context/SelectDropContext';
import EditorSettingsModal from '../../Components/ui/EditorSettingsModal';
import { useDropPositionCorrection } from '../../Components/utils/drag-drop/useDropPositionCorrection';
import { useContainerSwitchingFeedback } from '../../Components/utils/drag-drop/useContainerSwitchingFeedback';
import SnapGridControls from '../../Components/utils/grid/SnapGridControls';
import PageMenu from '../../Components/editor/PageMenu';
import ReplacePage from '../../Components/editor/ReplacePage';
import SaveTemplate from '../../Components/editor/SaveTemplate';
import LoadError from '../../Components/ui/LoadError';
import TopPropsManager from '../../Components/editor/TopPropsManager';
import useOpenPage from './useOpenPage';
import { planFor } from '@/lib/dashboard';
import { editorPage } from '@/lib/editorPage';
import { downloadPage } from '@/lib/pageFile';
import { pageKey } from '@/lib/pageList';
import { menuPages } from '@/lib/siteMenu';
import { PagesProvider } from '../../Components/utils/context/PagesContext';
import { takeable } from '@/lib/blockPlaces';
import { signInPath } from '@/lib/returnPath';
import { shortcut } from '@/lib/shortcuts';
import { draftPath, sitePath } from '@/lib/siteAddress';
import { unpublishSite } from '@/lib/siteRequests';

const time = (when) => new Date(when).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

const Tool = ({ label, ...button }) => (
  <Tooltip title={label}><Button size="large" className="h-11! w-11! shrink-0" aria-label={label} {...button} /></Tooltip>
);
const Gap = () => <span aria-hidden="true" className="mx-1 h-6 w-px shrink-0 bg-line" />;

function SaveState({ site, changed, opening, save }) {
  const kept = { saving: 'Saving…', saved: `Saved ${time(save.at)}`, failed: 'Not saved' }[save.state];
  return (
    <div className="flex flex-wrap gap-x-3 text-xs text-ink-soft" aria-live="polite">
      <span>{!site.isPublished ? 'Not published' : changed ? 'Changes not published' : 'Published'}</span>
      {!opening && kept && <span className={save.state === 'failed' ? 'font-semibold text-bad' : ''}>{kept}</span>}
    </div>
  );
}

const PanelHead = ({ title, onClose }) => (
  <div className="flex items-center justify-between border-b border-line pl-3">
    <h2 className="mb-0! text-sm font-semibold text-ink">{title}</h2>
    <Button type="text" className="h-11! w-11!" aria-label={`Hide ${title.toLowerCase()}`} title={`Hide ${title.toLowerCase()}`} icon={<MinusOutlined />} onClick={onClose} />
  </div>
);

// What an empty page shows in place of a blank sheet. Blocks can still be dropped around it.
const EmptyPage = ({ onStart }) => (
  <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center p-4 pb-28">
    <section aria-label="Empty page" className="pointer-events-auto flex max-w-sm flex-col gap-3 rounded-xl border border-line bg-panel p-6">
      <h2 className="mb-0! text-xl font-semibold text-ink">Nothing here yet</h2>
      <p className="m-0 text-ink-soft">Say what you do and get a finished page to change, or drag blocks in from the bar below.</p>
      <Button type="primary" size="large" className="h-11!" onClick={() => onStart('details')}>Build it from your details</Button>
      <Button size="large" className="h-11!" onClick={() => onStart('templates')}>Choose a template</Button>
    </section>
  </div>
);

const SiteEditorLayout = ({ siteId, siteData, starting, onEdit }) => {
  const { user, userData } = useAuth();
  const [site, setSite] = useState(siteData);
  const [openMenuNodeId, setOpenMenuNodeId] = useState(null);
  const [activeDrawer, setActiveDrawer] = useState(null);
  // Wide screens have room for both side panels; on narrow ones they open over the page, one at a time.
  const [wide] = useState(() => window.innerWidth >= 1100);
  const [layersOpen, setLayersOpen] = useState(wide);
  const [stylesOpen, setStylesOpen] = useState(wide);
  const openLayers = () => { setLayersOpen(true); if (!wide) setStylesOpen(false); };
  const openStyles = () => { setStylesOpen(true); if (!wide) setLayersOpen(false); };
  const [replacing, setReplacing] = useState(null);
  const [savingTemplate, setSavingTemplate] = useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [propsModalOpen, setPropsModalOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const { enabled, blank, query, actions, canUndo, canRedo } = useEditor((state, query) => ({
    enabled: state.options.enabled,
    // Not known until a page is in.
    blank: state.nodes.ROOT ? !state.nodes.ROOT.data.nodes.length : null,
    canUndo: query.history.canUndo(),
    canRedo: query.history.canRedo()
  }));
  const onPublished = useCallback((now) => setSite((before) => ({ ...before, ...now })), []);
  const { pages, page, shown, opening, problem, save, history, changed, publish, dismissProblem, open, add, rename, remove, edited, saveNow } = useOpenPage({ uid: user.uid, siteId, site, onPublished, query, actions });
  onEdit.current = edited;
  const inMenu = useMemo(() => menuPages(pages), [pages]);
  const ready = Boolean(shown) && !opening;

  // A site made a moment ago goes straight to filling it in.
  const greeted = useRef(false);
  useEffect(() => {
    if (!ready || blank === null || greeted.current) return;
    greeted.current = true;
    if (starting && blank) setReplacing('details');
  }, [ready, blank, starting]);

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

  const removePicked = () => {
    const nodes = query.getNodes();
    const going = takeable((id) => nodes[id]?.data, [...query.getEvent('selected').all()]);
    if (going.length) actions.delete(going);
  };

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
      const wanted = { undo, redo, save: saveIt, ...(enabled && { delete: removePicked }) }[shortcut(event)];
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
    if (await saveNow()) tab.location = draftPath(user.username, site, pageKey(page) === 'home' ? '' : pageKey(page));
    else tab.close();
  };

  const publicAddress = sitePath(user.username, site);
  const publishing = async (work) => {
    setBusy(true);
    try {
      await work();
    } catch (error) {
      console.error('Could not change what visitors see', error);
      message.error({ content: error.code ? error.message : 'That didn’t work. Check your connection and try again.', duration: 6 });
    } finally {
      setBusy(false);
    }
  };
  const putLive = () => publishing(async () => {
    document.activeElement?.blur?.();
    const wasLive = site.isPublished;
    if (!(await publish())) return;
    message.success({
      content: <>{wasLive ? 'Changes published.' : 'Published. Your site is live.'} <a className="ml-2 underline!" href={publicAddress} target="_blank" rel="noreferrer">View site</a></>,
      key: 'publish', duration: 8
    });
  });
  const takeDown = () => publishing(async () => {
    onPublished(await unpublishSite(siteId));
    message.success({ content: 'Unpublished. Only you can see your site now.', key: 'publish', duration: 6 });
  });

  const readPage = () => query.serialize();
  const replacePage = (text) => {
    const first = blank;
    try {
      actions.deserialize(JSON.stringify(editorPage(JSON.parse(text))));
    } catch (error) {
      console.error('Could not open that page', error);
      message.error({ content: 'That page uses blocks this editor does not have, so nothing was changed.', duration: 6 });
      return;
    }
    setReplacing(null);
    message.success({ content: first ? 'Your page is ready. Click anything on it to change it.' : 'Page replaced. Undo brings the old one back.', duration: 6 });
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

  const previewButton = <Button size="large" className="h-11! shrink-0" disabled={!ready} onClick={preview}>Preview</Button>;

  return (
    <PagesProvider pages={inMenu} siteName={site.name} openPage={page && pageKey(page)}>
    <div className="flex h-screen w-full flex-col">
      {/* On a phone the tools get a row of their own, so publishing is never scrolled out of sight. */}
      <div className="relative z-40 flex flex-wrap items-center gap-2 border-b border-line bg-panel px-4 py-3 lg:flex-nowrap">
        <div className="flex min-w-0 flex-1 items-center gap-2 lg:flex-none">
          <Tool label="Back to dashboard" type="text" icon={<ArrowLeftOutlined />} onClick={async () => { await saveNow(); window.location.href = '/dashboard'; }} />
          <div className="mr-2 min-w-0 lg:min-w-36">
            <div className="max-w-56 truncate font-semibold text-ink">{site.name || 'Untitled site'}</div>
            <SaveState site={site} changed={changed} opening={opening} save={save} />
          </div>
        </div>
        <div className="hidescroll order-last flex w-full items-center gap-2 overflow-x-auto lg:order-none lg:w-auto lg:min-w-0 lg:flex-1">
          <span className="contents lg:hidden">{previewButton}</span>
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
          <Tool label={blank ? 'Start this page' : 'Replace this page'} icon={<ImportOutlined />} disabled={!ready} onClick={() => setReplacing('details')} />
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
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <span className="hidden lg:contents">{previewButton}</span>
          <Button size="large" className="h-11!" type="primary" loading={busy} disabled={!ready || (site.isPublished && !changed)} onClick={putLive}>
            {!site.isPublished ? 'Publish' : changed ? <span>Publish<span className="max-sm:sr-only"> changes</span></span> : 'Published'}
          </Button>
          {site.isPublished && (
            <Dropdown
              menu={{
                items: [
                  { key: 'view', icon: <ExportOutlined />, label: <a href={publicAddress} target="_blank" rel="noreferrer">View site</a> },
                  { key: 'unpublish', icon: <StopOutlined />, label: 'Unpublish', onClick: takeDown }
                ]
              }}
              trigger={['click']} placement="bottomRight" disabled={busy}
            >
              <Button size="large" className="h-11! w-11! shrink-0" title="Your published site" aria-label="Your published site" icon={<MoreOutlined />} />
            </Dropdown>
          )}
        </div>
      </div>

      {problem && <Alert banner type="error" message={problem.message} action={<Button onClick={problem.retry}>Try again</Button>} closable={Boolean(shown)} onClose={dismissProblem} />}
      {save.state === 'failed' && !opening && <Alert banner type="error" message={save.why} action={<Button onClick={saveNow}>Save now</Button>} />}

      {/* Main Editor Area */}
      <div className="relative flex-1 overflow-hidden">
        <div data-canvas-view className={`relative isolate h-full overflow-auto bg-soft ${wide && enabled && layersOpen ? 'ml-68' : ''} ${wide && enabled && stylesOpen ? 'mr-76' : ''}`}>
          {opening && (
            <div role="status" className="absolute inset-0 z-50 flex justify-center bg-panel/90 px-6 pt-24">
              <span className="sr-only">Opening the page</span>
              <div className="w-full max-w-3xl"><Skeleton active title paragraph={{ rows: 10 }} /></div>
            </div>
          )}
          {enabled && ready && blank && <EmptyPage onStart={setReplacing} />}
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
          <section aria-label="Style" data-panel className={`absolute right-2 top-2 ${wide ? 'bottom-2' : 'bottom-20'} z-30 flex flex-col overflow-hidden rounded-lg border border-line bg-panel w-72`}>
            <PanelHead title="Style" onClose={() => setStylesOpen(false)} />
            <div className="hidescroll min-h-0 flex-1 overflow-y-auto">
              <AskForChange plan={planFor(userData)} roomy={!wide} />
              <StylePanel roomy={!wide} />
            </div>
          </section>
        )}
        {enabled && shown && !layersOpen && <Button size="large" className={`absolute! left-2 z-20 h-11! ${wide ? 'top-2' : 'bottom-20'}`} icon={<LayoutOutlined />} onClick={openLayers}>Layers</Button>}
        {enabled && shown && !stylesOpen && <Button size="large" className={`absolute! right-2 z-20 h-11! ${wide ? 'top-2' : 'bottom-20'}`} icon={<FormatPainterOutlined />} onClick={openStyles}>Style</Button>}
      </div>

      <ReplacePage tab={replacing} blank={blank} site={{ id: siteId, name: site.name }} onClose={() => setReplacing(null)} onPick={replacePage} plan={planFor(userData)} />
      <SaveTemplate open={savingTemplate} onClose={() => setSavingTemplate(false)} readPage={readPage} />
      <TopPropsManager open={propsModalOpen} onClose={() => setPropsModalOpen(false)} />
      <EditorSettingsModal visible={settingsModalOpen} onClose={() => setSettingsModalOpen(false)} />
    </div>
    </PagesProvider>
  );
};

const Opening = () => (
  <div role="status" className="p-8">
    <span className="sr-only">Opening your site</span>
    <Skeleton active title paragraph={{ rows: 10 }} />
  </div>
);

function SiteEditor() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const siteId = searchParams.get('site');
  const [site, setSite] = useState(null);
  const [trouble, setTrouble] = useState(null); // 'missing' | 'failed'
  const onEdit = useRef(() => {});
  const uid = user?.uid;

  useEffect(() => {
    if (!loading && !uid) router.replace(signInPath(window.location));
  }, [loading, uid, router]);

  const load = useCallback(async () => {
    setTrouble(null);
    try {
      setSite(await getSite(uid, siteId));
    } catch (error) {
      setTrouble(error.message === 'Site not found' ? 'missing' : 'failed');
    }
  }, [uid, siteId]);
  useEffect(() => {
    if (!uid) return;
    if (siteId) load();
    else setTrouble('missing');
  }, [uid, siteId, load]);

  if (trouble) {
    return (
      <div className="mx-auto flex max-w-xl flex-col items-start gap-4 px-4 py-16">
        {trouble === 'missing'
          ? <p role="alert" className="m-0 text-lg text-ink">There&rsquo;s no site here. It may have been deleted, or it belongs to a different account.</p>
          : <LoadError onRetry={load}>Your site could not be opened. Check your connection.</LoadError>}
        <Button size="large" href="/dashboard?tab=sites">Go to your websites</Button>
      </div>
    );
  }
  if (!site) return <Opening />;

  return (
    <Editor
      onNodesChange={() => onEdit.current()}
      resolver={blocks}
    > 
        <MultiSelectProvider>
          <SelectDropProvider>
            <SiteEditorLayout siteId={siteId} siteData={site} starting={searchParams.get('start') === '1'} onEdit={onEdit} />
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
    <Suspense fallback={<Opening />}>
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
