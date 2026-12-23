'use client';
import { useEffect, useState } from 'react';
import { Button, Drawer, Empty, Segmented, Select, Skeleton } from 'antd';
import { StarFilled } from '@ant-design/icons';
import LoadError from '../ui/LoadError';
import ListTools from '../ui/ListTools';
import useAnswer from '../../Hooks/useAnswer';
import { askServer } from '@/lib/authFetch';
import { SORTS, categoriesIn, categoryName, inGallery, sentence, usedText } from '@/lib/galleryList';

// A template without a picture shows its first words, so it can still be told apart.
function Picture({ template, large }) {
  if (template.picture) return <img src={template.picture} alt="" loading="lazy" className="h-full w-full object-cover object-top" />;
  const [first = 'No picture', ...rest] = template.words || [];
  return (
    <span className="flex h-full flex-col justify-center gap-2 overflow-hidden bg-sunken px-6 text-left">
      <span className={`line-clamp-2 font-semibold text-ink ${large ? 'text-2xl' : 'text-lg'}`}>{first}</span>
      {rest.map((words) => <span key={words} className="truncate text-sm text-ink-soft">{words}</span>)}
    </span>
  );
}

function Standing({ template }) {
  if (template.takenDown) return <p className="m-0 text-sm text-warn">Taken down: {sentence(template.takenDown)} Only you can see it.</p>;
  if (template.mine) return <p className="m-0 text-sm text-ink-soft">{template.shared ? 'Yours, shared with everyone' : 'Yours, only you can see it'}</p>;
  return <p className="m-0 truncate text-sm text-ink-soft">by {template.maker}</p>;
}

function Card({ template, onOpen, onUse }) {
  return (
    <article className="flex flex-col overflow-hidden rounded-xl border border-line bg-panel">
      <button type="button" onClick={onOpen} aria-label={`About ${template.name}`} className="block aspect-[1200/630] w-full cursor-pointer border-0 border-b border-solid border-line bg-sunken p-0">
        <Picture template={template} />
      </button>
      <div className="flex flex-1 flex-col gap-1 p-4">
        <h3 className="m-0 line-clamp-2 text-base font-semibold text-ink">{template.name}</h3>
        <Standing template={template} />
        <div className="mt-auto flex items-center justify-between gap-3 pt-3">
          <span className="min-w-0 truncate text-sm text-ink-faint">{template.why || categoryName(template.category)}</span>
          <Button onClick={() => onUse(template)}>Use template</Button>
        </div>
      </div>
    </article>
  );
}

function About({ template, onUse }) {
  const facts = [
    ['Made for', categoryName(template.category)],
    ['Made by', template.mine ? 'You' : template.maker],
    ['Used', usedText(template.uses)],
    ...(template.ratings ? [['Rated', <span key="rating"><StarFilled className="mr-1 text-accent!" aria-hidden="true" />{template.rating.toFixed(1)} out of 5, by {template.ratings} {template.ratings === 1 ? 'person' : 'people'}</span>]] : []),
    ...(template.tags.length ? [['Style', template.tags.join(', ')]] : [])
  ];
  return (
    <div className="flex flex-col gap-5">
      <div className="aspect-[1200/630] overflow-hidden rounded-xl border border-line"><Picture template={template} large /></div>
      {(template.takenDown || template.mine) && <Standing template={template} />}
      {template.description && <p className="m-0 whitespace-pre-line text-ink">{template.description}</p>}
      <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
        {facts.map(([name, value]) => <div key={name} className="contents"><dt className="text-ink-faint">{name}</dt><dd className="m-0 text-ink">{value}</dd></div>)}
      </dl>
      <div>
        <Button type="primary" size="large" onClick={() => onUse(template)}>Use template</Button>
        <p className="m-0 mt-3 text-sm text-ink-soft">You get your own copy to change. The template stays as it is.</p>
      </div>
    </div>
  );
}

const grid = 'grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3';

// `onUse` gets the template someone picked. `signedIn` decides whether what they
// open is remembered, so their suggestions get better. `picked` is the id of one they
// chose before signing in: `onPicked` gets it, or nothing if it is gone.
export default function Gallery({ onUse, signedIn, picked, onPicked }) {
  const { answer, error, reload } = useAnswer('/api/gallery');
  const [filters, setFilters] = useState({ words: '', category: '', only: '', sort: 'suggested' });
  const [about, setAbout] = useState(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (answer && picked) onPicked(answer.templates.find(({ id }) => id === picked));
  }, [answer, picked]); // eslint-disable-line react-hooks/exhaustive-deps

  if (error) return <LoadError onRetry={reload}>The templates could not be loaded.</LoadError>;
  if (!answer) return <div className={grid} role="status" aria-label="Loading templates">{[1, 2, 3, 4, 5, 6].map((n) => <Skeleton.Node key={n} active className="aspect-[4/3] h-auto! w-full!" />)}</div>;

  const { templates } = answer;
  if (templates.length === 0) return <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No templates yet. Make a page you like in the editor, then save it as a template to see it here." />;

  const change = (more) => setFilters((before) => ({ ...before, ...more }));
  const found = inGallery(templates, filters);
  const look = (template) => {
    setAbout(template);
    setOpen(true);
    if (signedIn) askServer('POST', '/api/analytics/track', { type: 'view', templateId: template.id, category: template.category, tags: template.tags }).catch(() => {});
  };

  return (
    <div className="flex flex-col gap-6">
      <ListTools label="Search templates" words={filters.words} onWords={(words) => change({ words })}>
        {templates.some(({ mine }) => mine) && <Segmented options={[{ value: '', label: 'All' }, { value: 'mine', label: 'Yours' }]} value={filters.only} onChange={(only) => change({ only })} />}
        <Select className="min-w-44!" aria-label="What it's for" value={filters.category} onChange={(category) => change({ category })} options={[{ value: '', label: 'Any kind' }, ...categoriesIn(templates)]} />
        <Select className="min-w-36!" aria-label="Order" value={filters.sort} onChange={(sort) => change({ sort })} options={SORTS} />
      </ListTools>
      {found.length === 0
        ? <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No template matches that."><Button onClick={() => setFilters({ words: '', category: '', only: '', sort: filters.sort })}>Show all templates</Button></Empty>
        : <div className={grid}>{found.map((template) => <Card key={template.id} template={template} onOpen={() => look(template)} onUse={onUse} />)}</div>}
      <Drawer title={about?.name} open={open} onClose={() => setOpen(false)} width="min(520px, 100vw)">
        {about && <About template={about} onUse={(template) => { setOpen(false); onUse(template); }} />}
      </Drawer>
    </div>
  );
}
