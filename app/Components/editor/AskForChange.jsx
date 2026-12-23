'use client';

import React, { useState } from 'react';
import { Button, Input } from 'antd';
import { useEditor } from '@craftjs/core';
import PlanPicker from '../billing/PlanPicker';
import { askServer } from '@/lib/authFetch';
import { workOut } from '@/lib/changeWords';
import { applyChanges } from '@/lib/pageChanges';

const askTheAi = (request) => askServer('POST', '/api/ai/page-changes', request);

// Says what to change in plain words, for the whole page. Everything asked for at once is one step to undo.
export default function AskForChange({ plan, roomy }) {
  const { actions, query } = useEditor();
  const [said, setSaid] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [plans, setPlans] = useState(false);
  const free = plan.id === 'free';

  const change = async () => {
    if (!said.trim() || busy) return;
    setBusy(true);
    setResult(null);
    try {
      const { changes, notes, left, plans: more } = await workOut(said, query.getSerializedNodes(), free ? null : askTheAi);
      // The page as it is now: the AI takes a moment, and the owner may have carried on.
      const now = query.getSerializedNodes();
      const { page, done, missed } = applyChanges(now, changes);
      if (page !== now) actions.deserialize(page);
      const told = [...missed, ...notes];
      setResult({ done, told: done.length || told.length ? told : ['Nothing on the page changed. Try saying it another way.'], more, after: page !== now && query.serialize() });
      // What is done leaves the box, and what wasn't clear stays to be said another way.
      if (done.length) setSaid(left || '');
    } catch (error) {
      console.error('Could not change the page', error);
      setResult({ done: [], told: ['The page couldn’t be changed. Please try again.'] });
    } finally {
      setBusy(false);
    }
  };

  const undo = () => {
    if (query.serialize() === result.after) {
      actions.history.undo();
      setResult({ done: ['Undone.'], told: [] });
    } else setResult({ done: [], told: ['The page has changed since then. Use Undo at the top to step back.'] });
  };

  return (
    <form className="flex flex-col gap-2 border-b border-line p-3" onSubmit={(event) => { event.preventDefault(); change(); }}>
      <label htmlFor="ask-change" className="text-sm font-semibold text-ink">Tell the page what to change</label>
      <Input.TextArea
        id="ask-change" value={said} autoSize={{ minRows: 2, maxRows: 6 }} maxLength={1000} placeholder="Make it darker, put booking first" aria-describedby="ask-change-said"
        onChange={(event) => setSaid(event.target.value)}
        onPressEnter={(event) => { if (!event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); change(); } }}
      />
      <Button type="primary" htmlType="submit" size={roomy ? 'large' : 'middle'} loading={busy} disabled={!said.trim()}>Change the page</Button>
      <div id="ask-change-said" role="status" className="flex flex-col gap-1 text-sm">
        {!result && <span className="text-ink-soft">Or try “make the buttons blue” or “move the photos to the top”.</span>}
        {result?.done.length > 0 && <span className="text-ink">{result.done.join(' ')}</span>}
        {result?.told.map((line) => <span key={line} className="text-ink-soft">{line}</span>)}
      </div>
      {(result?.after || result?.more) && (
        <div className="flex gap-2">
          {result.after && <Button size={roomy ? 'large' : 'middle'} onClick={undo}>Undo</Button>}
          {result.more && <Button size={roomy ? 'large' : 'middle'} onClick={() => setPlans(true)}>See plans</Button>}
        </div>
      )}
      {free && <PlanPicker open={plans} onClose={() => setPlans(false)} currentPlan={plan} reason="The AI helper comes with the Pro and Business plans." />}
    </form>
  );
}
