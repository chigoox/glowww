'use client';
import { useEffect, useRef } from 'react';

// Text on the page, being typed over. React only puts the words in once: redrawing them
// while someone types would send the cursor back to the start after every letter.
export default function TypeHere({ text, onType, onDone, box, ...rest }) {
  const own = useRef(null);
  const here = box || own;
  const first = useRef(text);

  useEffect(() => {
    const element = here.current;
    element.textContent = first.current;
    element.focus();
    const cursor = document.createRange();
    cursor.selectNodeContents(element);
    cursor.collapse(false);
    const chosen = window.getSelection();
    chosen.removeAllRanges();
    chosen.addRange(cursor);
  }, [here]);

  const key = (event) => {
    if (event.nativeEvent.isComposing || !(event.key === 'Escape' || (event.key === 'Enter' && !event.shiftKey))) return;
    event.preventDefault();
    onDone();
  };

  return (
    <span
      role="textbox" aria-multiline="true" aria-label="Text" contentEditable="plaintext-only" suppressContentEditableWarning
      onInput={({ currentTarget }) => onType(currentTarget.innerText.replace(/\n$/, ''))} onKeyDown={key} {...rest} ref={here}
    />
  );
}
