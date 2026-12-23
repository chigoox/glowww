'use client';

import { useRef, useState } from 'react';
import { filledIn } from '@/lib/blockStyle';
import { fieldsIn, startingAnswers } from '@/lib/formFields';
import { wordsOn } from '@/lib/readable';
import { sendForm } from '@/lib/sendForm';
import { siteLink } from '@/lib/siteMenu';
import { NEW_FORM, boxStyle } from './boxStyle';
import { AnswersProvider } from './FormContext';
import './form.css';

const SIZES = { small: 'is-small', large: 'is-large' };

// A form visitors fill in, around its questions. What they write goes to the site's owner,
// and is kept here until then, never in the page itself. `blocks` are the saved blocks of
// the page, or a way to get them. `frame` is what the editor adds around it.
export default function FormView({ id, given, site: { pages, base }, live = true, livePage, blocks, frame: { ref, outline, onContextMenu } = {}, children }) {
  const props = filledIn(NEW_FORM, given);
  const [typed, setTyped] = useState({});
  const [problems, setProblems] = useState({});
  const [outcome, setOutcome] = useState(null);
  const [sending, setSending] = useState(false);
  const trapRef = useRef(null);

  const answer = (field, value) => {
    setTyped((all) => ({ ...all, [field]: value }));
    setProblems(({ [field]: answered, ...others }) => others);
    setOutcome(null);
  };

  const send = async (event) => {
    event.preventDefault();
    if (!live || sending) return;
    const all = typeof blocks === 'function' ? blocks() : blocks;
    const read = (block) => all[block];
    const fields = fieldsIn(read, id);
    setSending(true);
    setOutcome(null);
    const answered = await sendForm({
      where: livePage && { ...livePage, formId: id }, fields, values: startingAnswers(read, fields, typed), leaveEmpty: trapRef.current?.value || ''
    });
    setSending(false);
    setProblems(answered.problems || {});
    if (answered.problems) {
      document.getElementById(`field-${fields.find((field) => answered.problems[field.id])?.id}`)?.focus();
      return;
    }
    const next = answered.sent && props.redirectAfterSubmit && siteLink(props.redirectUrl, { base, pages });
    if (next) return window.location.assign(next);
    if (answered.sent) setTyped({});
    setOutcome(answered);
  };

  return (
    <form
      ref={ref} id={props.id || undefined}
      noValidate
      className={props.className || undefined}
      style={{ ...boxStyle(props, NEW_FORM), outline, outlineOffset: outline && 2 }}
      onSubmit={send}
      onContextMenu={onContextMenu}
    >
      {(props.formTitle || props.formDescription) && (
        <div style={{ marginBottom: 24 }}>
          {props.formTitle && <h3 className="site-form-title">{props.formTitle}</h3>}
          {props.formDescription && <p className="site-form-about">{props.formDescription}</p>}
        </div>
      )}

      <AnswersProvider value={{ values: typed, problems, answer }}>
        {children}
      </AnswersProvider>

      <div className="site-form-trap" aria-hidden="true">
        <label>Leave this empty<input ref={trapRef} type="text" tabIndex={-1} autoComplete="off" /></label>
      </div>

      <button
        type="submit"
        className={`site-form-send ${SIZES[props.submitButtonSize] || ''}`}
        style={{ width: props.submitButtonWidth, backgroundColor: props.submitButtonColor, color: wordsOn(props.submitButtonColor), marginTop: 24, borderRadius: /^\d+px$/.test(props.borderRadius) ? `min(6px, ${props.borderRadius})` : undefined }}
        aria-disabled={sending || undefined}
      >
        {sending ? 'Sending…' : props.submitButtonText || 'Send'}
      </button>

      <div aria-live="polite">
        {outcome?.sent && <p className="site-form-note is-sent">{props.successMessage || 'Your message was sent.'}</p>}
        {outcome?.error && <p className="site-form-note is-unsent">{outcome.error}</p>}
      </div>
    </form>
  );
}
