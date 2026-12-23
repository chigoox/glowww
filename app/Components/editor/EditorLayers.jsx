'use client'

import React, { useEffect, useRef, useState } from 'react';
import { useEditor } from '@craftjs/core';
import { Layers, useLayer, EditableLayerName } from '@craftjs/layers';
import {
  AppstoreOutlined, BlockOutlined, CaretDownOutlined, CaretRightOutlined, DeleteOutlined, FontSizeOutlined,
  FormOutlined, HomeOutlined, LinkOutlined, MenuOutlined, PictureOutlined, PlayCircleOutlined, SearchOutlined, ShopOutlined, TableOutlined,
} from '@ant-design/icons';
import { Input } from 'antd';

const ICONS = {
  Root: HomeOutlined, Box: BlockOutlined, FlexBox: AppstoreOutlined, GridBox: TableOutlined, Text: FontSizeOutlined, Paragraph: FontSizeOutlined,
  TextArea: FontSizeOutlined, Image: PictureOutlined, Carousel: PictureOutlined, Video: PlayCircleOutlined, Link: LinkOutlined, NavBar: MenuOutlined,
  Form: FormOutlined, FormInput: FormOutlined, ShopFlexBox: ShopOutlined,
};
const iconOf = (node) => ICONS[node.data.name] || ICONS[node.data.displayName] || BlockOutlined;
const nameOf = (node) => (node.data.name === 'Root' ? 'Page' : null) || node.data.custom?.displayName || node.data.displayName || node.data.name || 'Block';
/** The words a block shows, to tell one text block from the next. */
const wordsOf = (node) => String(node.data.props?.text || node.data.props?.content || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();

const Row = ({ selected, children, ...rest }) => (
  <div {...rest} className={`group flex min-h-8 cursor-pointer items-center gap-2 pr-1 text-xs text-ink ${selected ? 'bg-accent-soft' : 'hover:bg-soft'}`}>{children}</div>
);

function LayerHeader() {
  const { id, depth, expanded, connectors, actions } = useLayer((layer) => ({ expanded: layer.expanded }));
  const { node, selected, actions: editor } = useEditor((state) => ({ node: state.nodes[id], selected: state.events.selected?.has?.(id) || false }));
  if (!node) return null;
  const Icon = iconOf(node);
  const name = nameOf(node);
  const inside = node.data.nodes?.length > 0;

  return (
    <div ref={(dom) => { if (dom) connectors.layerHeader(connectors.drag(dom)); }}>
      <Row selected={selected} style={{ paddingLeft: depth * 14 + 6 }} onClick={() => editor.selectNode(id)}>
        {inside ? (
          <button type="button" aria-label={expanded ? `Close ${name}` : `Open ${name}`} aria-expanded={expanded} className="flex h-6 w-5 items-center justify-center text-ink-soft" onClick={(event) => { event.stopPropagation(); actions.toggleLayer(); }}>
            {expanded ? <CaretDownOutlined /> : <CaretRightOutlined />}
          </button>
        ) : <span className="w-5" />}
        <Icon className="text-ink-soft" />
        <span className="min-w-0 flex-1 truncate">{id === 'ROOT' ? 'Page' : <span title="Double-click to rename"><EditableLayerName /></span>}</span>
        {selected && id !== 'ROOT' && (
          <button type="button" aria-label={`Delete ${name}`} title="Delete" className="flex h-7 w-7 items-center justify-center rounded text-bad" onClick={(event) => { event.stopPropagation(); editor.delete(id); }}>
            <DeleteOutlined />
          </button>
        )}
      </Row>
    </div>
  );
}

function Layer({ children }) {
  const { id, expanded, connectors, actions } = useLayer((layer) => ({ expanded: layer.expanded }));
  // The page itself starts open: closed, the list would show one row and nothing else.
  const opened = useRef(false);
  useEffect(() => {
    if (id !== 'ROOT' || opened.current) return;
    opened.current = true;
    if (!expanded) actions.toggleLayer();
  }, [id, expanded, actions]);
  return (
    <div ref={(dom) => { if (dom) connectors.layer(dom); }} data-layer={id}>
      <LayerHeader />
      {expanded && children}
    </div>
  );
}

function Found({ words }) {
  const { nodes, selected, actions } = useEditor((state) => ({ nodes: state.nodes, selected: state.events.selected }));
  const found = Object.entries(nodes).filter(([, node]) => `${nameOf(node)} ${wordsOf(node)}`.toLowerCase().includes(words.toLowerCase()));
  if (!found.length) return <p className="mb-0! px-3 py-4 text-xs text-ink-soft">Nothing on this page matches “{words}”.</p>;
  return found.map(([id, node]) => {
    const Icon = iconOf(node);
    return (
      <Row key={id} selected={selected?.has?.(id)} style={{ paddingLeft: 12 }} role="button" tabIndex={0} onClick={() => actions.selectNode(id)} onKeyDown={(event) => { if (event.key === 'Enter') actions.selectNode(id); }}>
        <Icon className="text-ink-soft" />
        <span className="min-w-0 flex-1 truncate">{nameOf(node)}{wordsOf(node) && <span className="ml-2 text-ink-soft">{wordsOf(node)}</span>}</span>
      </Row>
    );
  });
}

/** Everything on the page as a list: pick, rename, reorder by dragging, or search for it. */
export const EditorLayers = ({ expandRootOnLoad = true }) => {
  const [words, setWords] = useState('');
  return (
    <div className="flex h-full min-h-0 flex-col bg-panel">
      <div className="p-2">
        <Input size="small" className="h-8!" prefix={<SearchOutlined />} aria-label="Search the page" placeholder="Search the page" value={words} onChange={(event) => setWords(event.target.value)} allowClear />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto pb-2">
        {words.trim() ? <Found words={words.trim()} /> : <Layers expandRootOnLoad={expandRootOnLoad} renderLayer={Layer} />}
      </div>
    </div>
  );
};

export default EditorLayers;
