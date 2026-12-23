'use client';

import { Children, useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { Element, useEditor, useNode } from '@craftjs/core';
import { areaName, fieldsIn, startingAnswers } from '@/lib/formFields';
import { wordsOn } from '@/lib/readable';
import { sendForm } from '@/lib/sendForm';
import { siteLink } from '@/lib/siteMenu';
import ContextMenu from '../../utils/context/ContextMenu';
import { usePages } from '../../utils/context/PagesContext';
import useEditorDisplay from '../../utils/context/useEditorDisplay';
import { useContextMenu } from '../../utils/hooks/useContextMenu';
import { FormInput } from '../Input';
import PortalControls from '../support/PortalControls';
import { boxStyle, filledIn } from '../form/boxStyle';
import { AnswersProvider, useLivePage } from '../form/FormContext';
import useBlockFrame from '../form/useBlockFrame';
import '../form/form.css';

// Only owners open the settings, so visitors never download them.
const FormSettings = dynamic(() => import('../form/FormSettings'), { ssr: false });

const SIZES = { small: 'is-small', large: 'is-large' };

// A form visitors fill in. What they write goes to the site's owner, and is kept here
// until then, never in the page itself.
export const Form = (given) => {
  const props = filledIn(Form.craft.props, given);
  const { id, selected, hovered, linkedNodes, actions: { setProp } } = useNode((node) => ({
    selected: node.events.selected, hovered: node.events.hovered, linkedNodes: node.data.linkedNodes
  }));
  const { actions: editorActions, query } = useEditor();
  const { hideEditorUI, isEditingEnabled } = useEditorDisplay();
  const { contextMenu, handleContextMenu, closeContextMenu } = useContextMenu();
  const picked = selected && !hideEditorUI;
  const { frameRef, dragRef, box, measure } = useBlockFrame(picked);
  const livePage = useLivePage();
  const { pages, base } = usePages();
  const [settingsOpen, setSettingsOpen] = useState(false);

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
    if (!hideEditorUI || sending) return;
    const blocks = query.getSerializedNodes();
    const read = (block) => blocks[block];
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

  const outline = hideEditorUI ? undefined : selected ? '2px solid #1890ff' : hovered ? '2px solid #40a9ff' : undefined;

  return (
    <>
      <form
        ref={frameRef} id={props.id || undefined}
        noValidate
        className={props.className || undefined}
        style={{ ...boxStyle(props, Form.craft.props), outline, outlineOffset: outline && 2 }}
        onSubmit={send}
        onContextMenu={hideEditorUI ? undefined : handleContextMenu}
      >
        {(props.formTitle || props.formDescription) && (
          <div style={{ marginBottom: 24 }}>
            {props.formTitle && <h3 className="site-form-title">{props.formTitle}</h3>}
            {props.formDescription && <p className="site-form-about">{props.formDescription}</p>}
          </div>
        )}

        <AnswersProvider value={{ values: typed, problems, answer }}>
          <Element canvas is={FormInputDropArea} id={areaName(linkedNodes, id)}>
            {isEditingEnabled && STARTERS.map((field) => <FormInput key={field.inputType} {...field} />)}
          </Element>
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

      {picked && (
        <PortalControls
          nodeId={id} boxPosition={box} updateBoxPosition={measure} dragRef={dragRef} targetRef={frameRef}
          onEditClick={() => setSettingsOpen(true)} editorActions={editorActions} craftQuery={query}
          minWidth={200} minHeight={100} onResize={measure} onResizeEnd={measure}
        />
      )}
      {!hideEditorUI && <ContextMenu visible={contextMenu.visible} position={{ x: contextMenu.x, y: contextMenu.y }} onClose={closeContextMenu} targetNodeId={id} />}
      {settingsOpen && <FormSettings formId={id} settings={props} setProp={setProp} onClose={() => setSettingsOpen(false)} />}
    </>
  );
};

// What a new form asks before its owner changes it.
const STARTERS = [
  { inputType: 'text', labelText: 'Your name', required: true, placeholder: '' },
  { inputType: 'email', labelText: 'Email', required: true, placeholder: '' },
  { inputType: 'textarea', labelText: 'Message', required: true, placeholder: '' }
];

// Where a form's questions sit.
export const FormInputDropArea = ({ children }) => {
  const { connectors: { connect } } = useNode();
  const { hideEditorUI } = useEditorDisplay();
  const empty = !Children.count(children);
  return (
    <div ref={connect} style={{ display: 'flex', flexDirection: 'column', gap: 16, width: '100%', minHeight: hideEditorUI ? undefined : 60 }}>
      {empty && !hideEditorUI && <p className="site-form-empty">Drag an Input here to ask a question</p>}
      {children}
    </div>
  );
};

const onlyInputs = (incoming) => [incoming].flat().every((node) => node?.data?.type === FormInput || node?.data?.name === 'FormInput');

Form.craft = {
  displayName: 'Form',
  props: {
    formTitle: 'Send us a message', formDescription: '', submitButtonText: 'Send',
    successMessage: 'Your message was sent. We will be in touch soon.', redirectAfterSubmit: false, redirectUrl: '', position: 'relative',
    top: 'auto', left: 'auto', right: 'auto', bottom: 'auto', zIndex: 'auto', width: '100%', minWidth: 'auto', maxWidth: '600px', height: 'auto',
    minHeight: 'auto', maxHeight: 'none', padding: '24px', paddingTop: '', paddingRight: '', paddingBottom: '', paddingLeft: '', margin: '0',
    marginTop: '', marginRight: '', marginBottom: '', marginLeft: '', backgroundColor: '#ffffff', backgroundImage: '', backgroundSize: 'cover',
    backgroundPosition: 'center', backgroundRepeat: 'no-repeat', backgroundAttachment: 'scroll', border: '1px solid #e8e8e8', borderTop: '',
    borderRight: '', borderBottom: '', borderLeft: '', borderRadius: '8px', borderTopLeftRadius: '', borderTopRightRadius: '',
    borderBottomLeftRadius: '', borderBottomRightRadius: '', borderColor: '#e8e8e8', borderStyle: 'solid', borderWidth: '1px',
    boxShadow: '0 4px 12px rgba(0, 0, 0, 0.1)', filter: 'none', backdropFilter: 'none', opacity: 1, transform: 'none', transformOrigin: 'center',
    scale: 1, rotate: 0, translateX: 0, translateY: 0, skewX: 0, skewY: 0, transition: 'all 0.3s ease', transitionProperty: 'all',
    transitionDuration: '0.3s', transitionTimingFunction: 'ease', transitionDelay: '0s', display: 'block', flexDirection: 'column',
    justifyContent: 'flex-start', alignItems: 'stretch', gap: '0px', flexWrap: 'nowrap', overflow: 'visible', overflowX: 'visible',
    overflowY: 'visible', submitButtonColor: '#1890ff', submitButtonSize: 'large', submitButtonWidth: '100%', className: ''
  },
  rules: { canDrag: () => true, canDrop: () => true, canMoveIn: onlyInputs, canMoveOut: () => true }
};

FormInputDropArea.craft = {
  displayName: 'InputDropArea',
  props: {},
  rules: { canDrag: () => false, canDrop: () => true, canMoveIn: onlyInputs, canMoveOut: () => true }
};
