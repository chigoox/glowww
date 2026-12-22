// Visitors to a pretend copy of the database that runs on this machine.
const { initializeApp, deleteApp, getApps } = require('firebase/app');
const { getFirestore, connectFirestoreEmulator, setLogLevel } = require('firebase/firestore');
const { getStorage, connectStorageEmulator } = require('firebase/storage');

const address = (name) => {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set. Run these with: npm run test:rules`);
  const [host, port] = value.split(':');
  return [host, Number(port)];
};

setLogLevel('silent');

// A project id that starts with "demo-" can never reach a real project.
const projectId = 'demo-glowww';
let count = 0;

function visitor(mockUserToken) {
  const app = initializeApp({ projectId, apiKey: 'demo', storageBucket: `${projectId}.appspot.com` }, `visitor-${count++}`);
  const options = mockUserToken ? { mockUserToken } : {};
  const db = getFirestore(app);
  connectFirestoreEmulator(db, ...address('FIRESTORE_EMULATOR_HOST'), options);
  const files = getStorage(app);
  connectStorageEmulator(files, ...address('FIREBASE_STORAGE_EMULATOR_HOST'), options);
  return { db, files };
}

module.exports = {
  nobody: () => visitor(),
  person: (uid, claims) => visitor({ sub: uid, ...claims }),
  // Skips the rules, the way the server does.
  server: () => visitor('owner'),
  leave: () => Promise.all(getApps().map(deleteApp)),
  async wipe() {
    const [host, port] = address('FIRESTORE_EMULATOR_HOST');
    await fetch(`http://${host}:${port}/emulator/v1/projects/${projectId}/databases/(default)/documents`, { method: 'DELETE' });
  }
};
