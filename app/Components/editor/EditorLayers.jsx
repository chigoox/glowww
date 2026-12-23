'use client'

import React, { useEffect, useRef, useState } from 'react';
import { useEditor } from '@craftjs/core';
import { Layers, useLayer } from '@craftjs/layers';
import {
  AppstoreOutlined, BlockOutlined, CaretDownOutlined, CaretRightOutlined, DeleteOutlined, FontSizeOutlined,
  FormOutlined, HomeOutlined, LinkOutlined, MenuOutlined, PictureOutlined, PlayCircleOutlined, SearchOutlined, ShopOutlined, TableOutlined,
} from '@ant-design/icons';
import { Input } from 'antd';
import { blockName, blockWords } from '@/lib/blockWords';

const ICONS = {
  Root: HomeOutlined, Box: BlockOutlined, FlexBox: AppstoreOutlined, GridBox: TableOutlined, Text: FontSizeOutlined, Paragraph: FontSizeOutlined,
  TextArea: FontSizeOutlined, Image: PictureOutlined, Carousel: PictureOutlined, Video: PlayCircleOutlined, Link: LinkOutlined, NavBar: MenuOutlined,
  Form: FormOutlined, FormInput: FormOutlined, ShopFlexBox: ShopOutlined,
};
const iconOf = (node) => ICONS[node.data.name] || ICONS[node.data.displayName] || BlockOutlined;

/** A block's name and the words it shows. Double-click to give it a name of its own. */
function LayerName({ id, node }) {
  const { actions } = useEditor();
  const [renaming, setRenaming] = useState(false);
  const name = blockName(node.data);
  const words = blockWords(node.data);
  const keep = (text) => {
    setRenaming(false);
    if (text.trim() !== name) actions.setCustom(id, (custom) => { custom.displayName = text.trim(); });
  };
  if (renaming) {
    return (
      <input
        autoFocus aria-label={`Name for ${name}`} defaultValue={name} maxLength={60} className="h-6 w-full rounded border border-line bg-page px-1 text-ink"
        onFocus={(event) => event.target.select()} onBlur={(event) => keep(event.target.value)} onClick={(event) => event.stopPropagation()}
        onKeyDown={(event) => { if (event.key === 'Enter') event.target.blur(); if (event.key === 'Escape') setRenaming(false); }}
      />
    );
  }
  return <span title="Double-click to rename" onDoubleClick={() => setRenaming(true)}>{name}{words && <span className="ml-2 text-ink-soft">{words}</span>}</span>;
}

const Row = ({ selected, children, ...rest }) => (
  <div {...rest} className={`group flex min-h-8 cursor-pointer items-center gap-2 pr-1 text-xs text-ink ${selected ? 'bg-accent-soft' : 'hover:bg-soft'}`}>{children}</div>
);

function LayerHeader() {
  const { id, depth, expanded, connectors, actions } = useLayer((layer) => ({ expanded: layer.expanded }));
  const { node, selected, actions: editor } = useEditor((state) => ({ node: state.nodes[id], selected: state.events.selected?.has?.(id) || false }));
  if (!node) return null;
  const Icon = iconOf(node);
  const name = blockName(node.data);
  const inside = node.data.nodes?.length > 0 || Object.keys(node.data.linkedNodes || {}).length > 0;

  return (
    <div ref={(dom) => { if (dom) connectors.layerHeader(connectors.drag(dom)); }}>
      <Row selected={selected} style={{ paddingLeft: depth * 14 + 6 }} onClick={() => editor.selectNode(id)}>
        {inside ? (
          <button type="button" aria-label={expanded ? `Close ${name}` : `Open ${name}`} aria-expanded={expanded} className="flex h-6 w-5 items-center justify-center text-ink-soft" onClick={(event) => { event.stopPropagation(); actions.toggleLayer(); }}>
            {expanded ? <CaretDownOutlined /> : <CaretRightOutlined />}
          </button>
        ) : <span className="w-5" />}
        <Icon className="text-ink-soft" />
        <span className="min-w-0 flex-1 truncate">{id === 'ROOT' ? name : <LayerName id={id} node={node} />}</span>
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
  const found = Object.entries(nodes).filter(([, node]) => `${blockName(node.data)} ${blockWords(node.data)}`.toLowerCase().includes(words.toLowerCase()));
  if (!found.length) return <p className="mb-0! px-3 py-4 text-xs text-ink-soft">Nothing on this page matches “{words}”.</p>;
  return found.map(([id, node]) => {
    const Icon = iconOf(node);
    return (
      <Row key={id} selected={selected?.has?.(id)} style={{ paddingLeft: 12 }} role="button" tabIndex={0} onClick={() => actions.selectNode(id)} onKeyDown={(event) => { if (event.key === 'Enter') actions.selectNode(id); }}>
        <Icon className="text-ink-soft" />
        <span className="min-w-0 flex-1 truncate">{blockName(node.data)}{blockWords(node.data) && <span className="ml-2 text-ink-soft">{blockWords(node.data)}</span>}</span>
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
