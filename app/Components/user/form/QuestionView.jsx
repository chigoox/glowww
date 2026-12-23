'use client';

import { filledIn } from '@/lib/blockStyle';
import { optionsOf, startingValue, written } from '@/lib/formFields';
import { panelLook } from '@/lib/panelLook';
import Field from './Field';
import { useAnswers } from './FormContext';
import { NEW_QUESTION } from './newQuestion';
import './form.css';

// Questions answered with several controls, which a <label> cannot point at.
const GROUPS = new Set(['radio', 'multiselect', 'transfer', 'rate']);
const TICKS = new Set(['checkbox', 'switch']);

// One question on a form, with its words in `label`. The answer belongs to the form around
// it. `frame` is what the editor adds around it.
export default function QuestionView({ id, given, live = true, label, frame: { ref, outline, onContextMenu } = {} }) {
  const props = filledIn(NEW_QUESTION, given);
  const { inputType, required, labelText, showLabel } = props;
  const { values, problems, answer } = useAnswers();

  const fieldId = `field-${id}`;
  const labelId = `${fieldId}-label`;
  const hint = written(props.placeholder, 'placeholder');
  const Label = GROUPS.has(inputType) ? 'div' : 'label';

  return (
    <div
      ref={ref}
      className={`site-question ${props.className}`.trim()}
      style={{
        ...panelLook({
          position: 'relative', width: props.width, height: props.height, display: props.display, flexDirection: props.flexDirection,
          gap: props.gap, padding: props.padding, backgroundColor: props.backgroundColor, borderRadius: props.borderRadius
        }, props, NEW_QUESTION),
        outline,
        '--field-width': props.inputWidth, '--field-height': props.inputHeight, '--field-background': props.inputBackgroundColor,
        '--field-border': props.inputBorderColor, '--field-radius': props.inputBorderRadius, '--field-size': props.inputFontSize,
        '--field-font': props.inputFontFamily, '--field-padding': props.inputPadding,
        '--field-focus': props.focusBorderColor, '--field-focus-ring': props.focusBoxShadow,
        '--field-bad': props.errorBorderColor, '--field-bad-ring': props.errorBoxShadow
      }}
      onContextMenu={onContextMenu}
    >
      {showLabel && (
        <Label id={labelId} htmlFor={Label === 'label' ? fieldId : undefined}>
          {label}
        </Label>
      )}

      {/* In the editor a click picks the question instead of answering it. */}
      <div inert={!live}>
        <Field
          id={fieldId} type={inputType} value={values[id] ?? startingValue(props)} onChange={(value) => answer(id, value)}
          options={optionsOf(props)} placeholder={hint} beside={TICKS.has(inputType) ? hint || (showLabel ? '' : labelText) : undefined}
          min={props.rangeMin} max={props.rangeMax} step={props.rangeStep}
          required={required} disabled={props.disabled} readOnly={props.readOnly}
          problem={problems[id]} labelledBy={showLabel ? labelId : undefined} name={hint || labelText}
        />
      </div>
    </div>
  );
}
