// Running the app on this machine must never reach the real project.
const load = (path) => { let found; jest.isolateModules(() => { found = require(path); }); return found; };

describe('running locally', () => {
  const before = { ...process.env };
  afterEach(() => { process.env = { ...before }; });

  it('uses the real project only when not asked to run locally', () => {
    expect(load('@/lib/firebaseConfig').firebaseConfig.projectId).toBe('glow-editor');
    process.env.NEXT_PUBLIC_FIREBASE_LOCAL = '1';
    expect(load('@/lib/firebaseConfig').firebaseConfig.projectId).toBe('demo-glowww');
  });

  it('ignores the real keys on the server', () => {
    Object.assign(process.env, {
      NEXT_PUBLIC_FIREBASE_LOCAL: '1',
      FIREBASE_SERVICE_ACCOUNT_BASE64: Buffer.from(JSON.stringify({ project_id: 'glow-editor' })).toString('base64')
    });
    expect(load('@/lib/firebaseAdmin').adminAuth.app.options).toMatchObject({ projectId: 'demo-glowww', storageBucket: 'demo-glowww.appspot.com' });
  });

  it('checks passwords on this machine', async () => {
    process.env.NEXT_PUBLIC_FIREBASE_LOCAL = '1';
    expect(load('@/lib/firebaseConfig').passwordCheckUrl).toMatch(/^http:\/\/127\.0\.0\.1:9099\//);
    delete process.env.NEXT_PUBLIC_FIREBASE_LOCAL;
    expect(load('@/lib/firebaseConfig').passwordCheckUrl).toMatch(/^https:\/\/identitytoolkit\.googleapis\.com\//);
  });
});

it('knows where the real project keeps its files', () => {
  const before = { ...process.env };
  const { privateKey } = require('crypto').generateKeyPairSync('rsa', { modulusLength: 2048, privateKeyEncoding: { type: 'pkcs8', format: 'pem' }, publicKeyEncoding: { type: 'spki', format: 'pem' } });
  Object.assign(process.env, { FIREBASE_PROJECT_ID: 'glow-editor', FIREBASE_CLIENT_EMAIL: 'a@glow-editor.test', FIREBASE_PRIVATE_KEY: privateKey });
  expect(load('@/lib/firebaseAdmin').adminStorage.bucket().name).toBe('glow-editor.firebasestorage.app');
  process.env = before;
});
