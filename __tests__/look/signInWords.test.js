import { whatWentWrong } from '@/lib/signInWords';

const firebase = (code) => Object.assign(new Error(`Firebase: Error (auth/${code}).`), { code: `auth/${code}` });

test('a wrong email and a wrong password read the same, whichever way the login service says it', () => {
  const said = ['invalid-credential', 'wrong-password', 'user-not-found', 'invalid-login-credentials'].map((code) => whatWentWrong(firebase(code)));
  expect(new Set(said).size).toBe(1);
  expect(said[0]).toMatch(/don’t match/);
});

test('somebody who closed the Google window is not told off', () => {
  expect(whatWentWrong(firebase('popup-closed-by-user'))).toBeNull();
  expect(whatWentWrong(firebase('cancelled-popup-request'))).toBeNull();
});

test('the login service’s own codes are never shown', () => {
  for (const code of ['email-already-in-use', 'too-many-requests', 'network-request-failed', 'popup-blocked', 'weak-password', 'user-disabled', 'invalid-email', 'internal-error', 'never-heard-of-it']) {
    const words = whatWentWrong(firebase(code));
    expect(words).toMatch(/\.$/);
    expect(words).not.toMatch(/firebase|auth\//i);
  }
});

test('our own server’s words are passed on, and nothing else’s are', () => {
  expect(whatWentWrong(Object.assign(new Error('Wrong username or password'), { code: 'SIGN_IN_FAILED' }))).toBe('Wrong username or password');
  expect(whatWentWrong(new TypeError("Cannot read properties of undefined (reading 'uid')"))).toBe('Something went wrong. Please try again.');
});
