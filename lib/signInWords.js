// What to tell somebody when signing in or up didn't work. Null means say nothing:
// they closed the window themselves.
const MISMATCH = 'That email and password don’t match. Try again, or reset your password.';

const WORDS = {
  'invalid-credential': MISMATCH,
  'invalid-login-credentials': MISMATCH,
  'wrong-password': MISMATCH,
  'user-not-found': MISMATCH,
  'invalid-email': 'Check the email address. Something in it isn’t right.',
  'email-already-in-use': 'There’s already an account with this email. Sign in instead.',
  'weak-password': 'Choose a longer password.',
  'too-many-requests': 'Too many tries. Wait a few minutes, or reset your password.',
  'user-disabled': 'This account has been turned off.',
  'network-request-failed': 'You seem to be offline. Check your connection and try again.',
  'popup-blocked': 'Your browser blocked the Google window. Allow pop-ups for this page and try again.',
  'account-exists-with-different-credential': 'You signed up with a password. Sign in with your email instead.',
  'popup-closed-by-user': null,
  'cancelled-popup-request': null
};

export function whatWentWrong({ code, message }) {
  const [, reason] = /^auth\/(.+)$/.exec(code || '') || [];
  if (reason in WORDS) return WORDS[reason];
  return !reason && code ? message : 'Something went wrong. Please try again.';
}
