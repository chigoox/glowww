'use client';

import React, { useState } from 'react';
import { useEditor } from '@craftjs/core';
import { ColorPicker, Input, InputNumber, Select, Switch } from 'antd';
import { asLines, asQuestion, choicesFrom } from '@/lib/formEditing';
import { UNWRITTEN, labelName, optionsOf } from '@/lib/formFields';
import { plain } from '@/lib/templatePage';
import EditorDialog, { Setting, SettingLine } from '../../editor/EditorDialog';

const TOGETHER = 500; // typing for this long is one step to undo

const KINDS = [
  { label: 'Written', options: [['text', 'Short text'], ['textarea', 'Long text'], ['email', 'Email'], ['tel', 'Phone number'], ['number', 'Number'], ['url', 'Web address']] },
  { label: 'Chosen', options: [['select', 'Drop-down list'], ['radio', 'One from a list'], ['multiselect', 'Several from a list'], ['checkbox', 'Tick box'], ['switch', 'On or off'], ['rate', 'Star rating'], ['range', 'Slider'], ['color', 'Color']] },
  { label: 'Date and time', options: [['date', 'Date'], ['time', 'Time'], ['datetime', 'Date and time'], ['month', 'Month'], ['week', 'Week']] }
].map(({ label, options }) => ({ label, options: options.map(([value, name]) => ({ value, label: name })) }));
// Kinds older pages may have. They stay as they are until somebody changes them.
const OLDER = {
  search: 'Search', autocomplete: 'Text with suggestions', mentions: 'Text with mentions', treeselect: 'Drop-down list (older)', cascader: 'Lists inside lists',
  transfer: 'Several from a list (older)', password: 'Password (never sent)', file: 'File (never sent)'
};
const HINTED = new Set(['text', 'textarea', 'email', 'tel', 'number', 'url', 'select', 'search', 'autocomplete', 'mentions', 'treeselect', 'cascader']);
const TYPED = new Set(['text', 'textarea', 'email', 'tel', 'number', 'url', 'search', 'autocomplete', 'mentions']);
const TICKS = new Set(['checkbox', 'switch']);
// Where each kind keeps its choices, and how it writes one down.
const CHOICES = {
  select: ['customOptions'], radio: ['customOptions'], multiselect: ['customOptions'],
  treeselect: ['treeData', ({ label, value }) => ({ title: label, value })], transfer: ['transferData', ({ label, value }) => ({ title: label, key: value })]
};

export default function FieldSettings({ fieldId, settings, setProp, onClose }) {
  const { actions, labelId, shownLabel } = useEditor((state) => {
    const linked = state.nodes[fieldId]?.data.linkedNodes;
    const id = linked?.[labelName(linked, fieldId)];
    return { labelId: id, shownLabel: state.nodes[id]?.data.props.text };
  });
  const { inputType: type, required } = settings;
  // The words above the box are a text block of their own, which can be typed in on the page too.
  const [question, setQuestion] = useState(() => (shownLabel === undefined ? settings.labelText : plain(shownLabel).replace(/\s*\*$/, '')));
  const [lines, setLines] = useState(() => asLines(optionsOf(settings)));

  const set = (name, value) => setProp((props) => { props[name] = value; }, TOGETHER);
  // What the owner wrote, without the stand-in words an older block started with.
  const words = (name, kind) => ({ id: `field-set-${name}`, value: settings[name] === UNWRITTEN[kind] ? '' : settings[name], onChange: (event) => set(name, event.target.value) });
  const color = (name, also) => (
    <ColorPicker value={settings[name]} showText onChange={(picked) => { set(name, picked.toHexString()); also?.(picked.toHexString()); }} />
  );

  const ask = (text, needed) => {
    setQuestion(text);
    setProp((props) => { props.labelText = text; props.required = needed; }, TOGETHER);
    if (labelId) actions.history.throttle(TOGETHER).setProp(labelId, (props) => { props.text = asQuestion(text, needed); });
  };

  const changeKind = (kind) => {
    set('inputType', kind);
    set('inputValue', '');
    setLines(asLines(optionsOf({ ...settings, inputType: kind })));
  };
  const [choicesIn, asChoice = (choice) => choice] = CHOICES[type] || [];
  const older = OLDER[type] && { label: 'Older', options: [{ value: type, label: OLDER[type] }] };

  return (
    <EditorDialog title="Question settings" onClose={onClose}>
      <Setting id="field-set-question" label="Question">
        <Input id="field-set-question" value={question} onChange={(event) => ask(event.target.value, required)} />
      </Setting>
      <SettingLine id="field-set-showLabel" label="Show the question above the box">
        <Switch id="field-set-showLabel" checked={settings.showLabel} onChange={(on) => set('showLabel', on)} />
      </SettingLine>
      <Setting id="field-set-kind" label="Kind of answer">
        <Select id="field-set-kind" value={type} options={older ? [...KINDS, older] : KINDS} virtual={false} listHeight={340} onChange={changeKind} />
      </Setting>
      <SettingLine id="field-set-required" label="Needs an answer" help="People can't send the form without it">
        <Switch id="field-set-required" checked={required} onChange={(on) => ask(question, on)} />
      </SettingLine>

      {choicesIn && (
        <Setting id="field-set-choices" label="Choices" help="One to a line">
          <Input.TextArea
            id="field-set-choices" value={lines} autoSize={{ minRows: 3, maxRows: 10 }}
            onChange={(event) => { setLines(event.target.value); set(choicesIn, choicesFrom(event.target.value, optionsOf(settings)).map(asChoice)); }}
          />
        </Setting>
      )}
      {type === 'cascader' && <p className="m-0 text-ink-soft">To change these choices, switch to a drop-down list.</p>}
      {type === 'range' && (
        <div className="grid grid-cols-3 gap-3">
          {[['rangeMin', 'Lowest'], ['rangeMax', 'Highest'], ['rangeStep', 'Goes up by']].map(([name, label]) => (
            <Setting key={name} id={`field-set-${name}`} label={label}>
              <InputNumber id={`field-set-${name}`} className="w-full!" min={name === 'rangeStep' ? 0.01 : undefined} value={settings[name]} onChange={(value) => value !== null && set(name, value)} />
            </Setting>
          ))}
        </div>
      )}
      {HINTED.has(type) && <Setting id="field-set-placeholder" label="Hint inside the box"><Input {...words('placeholder', 'placeholder')} /></Setting>}
      {TICKS.has(type) && <Setting id="field-set-placeholder" label="Words beside it"><Input {...words('placeholder', 'placeholder')} placeholder="Yes" /></Setting>}
      {TYPED.has(type) && <Setting id="field-set-inputValue" label="Already filled in" help="People can change it before they send"><Input {...words('inputValue')} /></Setting>}
      {required && <Setting id="field-set-errorMessage" label="If it is left empty, say"><Input {...words('errorMessage', 'missing')} placeholder="Fill in this field" /></Setting>}

      <SettingLine id="field-set-background" label="Box color">{color('inputBackgroundColor')}</SettingLine>
      <SettingLine id="field-set-border" label="Border color">{color('inputBorderColor')}</SettingLine>
      <SettingLine id="field-set-focus" label="Color while in use">{color('focusBorderColor', (hex) => set('focusBoxShadow', `0 0 0 2px ${hex.slice(0, 7)}33`))}</SettingLine>
    </EditorDialog>
  );
}
