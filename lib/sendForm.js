// Sends a form from the page a visitor is on. Says a message was sent only once
// the server has it.
import { isBlank, problemsWith } from '@/lib/formFields';

const UNSENT = 'Your message was not sent. Check your connection and try again.';

// `where` is { ownerId, siteId, pageId, formId }, or nothing when the page isn't live.
// Answers { sent }, { problems: { fieldId: what to do } } or { error: what to do }.
export async function sendForm({ where, fields, values, leaveEmpty }) {
  const problems = problemsWith(fields, values);
  if (Object.keys(problems).length) return { problems };
  if (isBlank(fields, values)) return { error: 'Fill in the form before you send it' };
  if (!where) return { error: 'This form sends messages once the site is published' };
  try {
    const response = await fetch('/api/forms', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...where, values, leaveEmpty })
    });
    const answer = await response.json();
    if (answer.ok) return { sent: true };
    return answer.problems ? { problems: answer.problems } : { error: answer.error || UNSENT };
  } catch {
    return { error: UNSENT };
  }
}
