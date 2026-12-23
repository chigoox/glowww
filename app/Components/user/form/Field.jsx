'use client';
import { written } from '@/lib/formFields';

const KINDS = { email: 'email', tel: 'tel', url: 'url', search: 'search', date: 'date', time: 'time', datetime: 'datetime-local', month: 'month', week: 'week' };
const FILLS_IN = { email: 'email', tel: 'tel', url: 'url' };
const STARS = [1, 2, 3, 4, 5];
const isOn = (value) => value === true || value === 'true';
const listOf = (value) => (Array.isArray(value) ? value : value ? String(value).split(',') : []);

function Choices({ id, type, many, options, value, onChange, about, ...rest }) {
  const picked = many ? listOf(value) : [value];
  const pick = (choice, on) => onChange(many ? options.map((option) => option.value).filter((one) => (one === choice ? on : picked.includes(one))) : choice);
  return (
    <div role={many ? 'group' : 'radiogroup'} className="site-choices" id={id} tabIndex={-1} {...about}>
      {options.map((option) => (
        <label key={option.value} className="site-choice">
          <input type={many ? 'checkbox' : 'radio'} name={id} value={option.value} checked={picked.includes(option.value)} onChange={(event) => pick(option.value, event.target.checked)} {...rest} />
          <span>{option.label}</span>
        </label>
      ))}
    </div>
  );
}

function Stars({ id, value, onChange, about, ...rest }) {
  return (
    <div role="radiogroup" className="site-stars" id={id} tabIndex={-1} {...about}>
      {STARS.map((star) => (
        <label key={star} className={star <= Number(value) ? 'is-lit' : undefined}>
          <input type="radio" name={id} value={star} checked={Number(value) === star} onChange={() => onChange(String(star))} {...rest} />
          <span aria-hidden="true">★</span>
          <span className="sr-only">{star === 1 ? '1 star' : `${star} stars`}</span>
        </label>
      ))}
    </div>
  );
}

// The control for one question. It keeps nothing itself: `value` is the answer so far,
// text or a list for questions that take several. `beside` is what a tick box says next to it.
export default function Field({ id, type = 'text', value, onChange, options = [], placeholder, beside, min, max, step, required, disabled, readOnly, problem, labelledBy, name }) {
  const about = {
    'aria-labelledby': labelledBy, 'aria-label': labelledBy ? undefined : name,
    'aria-describedby': problem ? `${id}-problem` : undefined, 'aria-invalid': problem ? true : undefined
  };
  const typed = { id, value: value ?? '', onChange: (event) => onChange(event.target.value), disabled, className: 'site-field', 'aria-required': required || undefined, ...about };
  const hint = written(placeholder, 'placeholder') || undefined;

  let control;
  if (type === 'textarea') {
    control = <textarea {...typed} rows={4} placeholder={hint} readOnly={readOnly} />;
  } else if (type === 'select' || type === 'treeselect') {
    control = (
      <select {...typed}>
        <option value="">{hint || 'Choose one'}</option>
        {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
    );
  } else if (type === 'cascader') {
    control = (
      <select {...typed} value={listOf(value).join()} onChange={(event) => onChange(listOf(event.target.value))}>
        <option value="">{hint || 'Choose one'}</option>
        {options.map(({ path }) => <option key={path.join()} value={path.join()}>{path.map((step) => options.find(({ value: known }) => known === step)?.label).join(': ')}</option>)}
      </select>
    );
  } else if (type === 'radio') {
    control = <Choices {...{ id, options, value, onChange, about, disabled }} />;
  } else if (type === 'multiselect' || type === 'transfer') {
    control = <Choices many {...{ id, options, value, onChange, about, disabled }} />;
  } else if (type === 'rate') {
    control = <Stars {...{ id, value, onChange, about, disabled }} />;
  } else if (type === 'checkbox' || type === 'switch') {
    control = (
      <label className="site-choice">
        <input {...typed} type="checkbox" role={type === 'switch' ? 'switch' : undefined} className={type === 'switch' ? 'site-switch' : undefined} value="true" checked={isOn(value)} onChange={(event) => onChange(String(event.target.checked))} />
        <span>{beside || 'Yes'}</span>
      </label>
    );
  } else if (type === 'range') {
    control = (
      <div className="site-range">
        <input {...typed} type="range" min={min} max={max} step={step} className={undefined} />
        <output htmlFor={id}>{value}</output>
      </div>
    );
  } else if (type === 'color') {
    control = <input {...typed} type="color" className="site-field site-color" />;
  } else if (type === 'number') {
    control = <input {...typed} type="text" inputMode="decimal" placeholder={hint} readOnly={readOnly} />;
  } else {
    const suggested = type === 'autocomplete' && options.length ? `${id}-suggestions` : undefined;
    control = (
      <>
        <input {...typed} type={KINDS[type] || 'text'} autoComplete={FILLS_IN[type]} list={suggested} placeholder={hint} readOnly={readOnly} />
        {suggested && <datalist id={suggested}>{options.map(({ label }) => <option key={label} value={label} />)}</datalist>}
      </>
    );
  }
  return (
    <>
      {control}
      {problem && <p id={`${id}-problem`} className="site-problem">{problem}</p>}
    </>
  );
}
