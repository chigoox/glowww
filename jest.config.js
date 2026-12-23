const nextJest = require('next/jest');

// next/jest compiles the app's own files the way Next does, so tests can load
// real route handlers and lib modules.
const createJestConfig = nextJest({ dir: './' });

/** @type {import('jest').Config} */
const config = {
  testEnvironment: 'node',
  setupFilesAfterEnv: ['<rootDir>/jest.setup.js'],
  setupFiles: ['<rootDir>/__tests__/support/noNetwork.js'],
  testMatch: [
    '**/__tests__/**/*.test.js'
  ],
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/$1'
  },
  testPathIgnorePatterns: [
    '<rootDir>/.next/',
    '<rootDir>/node_modules/'
  ],
  // A build rewrites this folder, so a test run beside one must not index it.
  modulePathIgnorePatterns: ['<rootDir>/.next/'],
  verbose: true
};

// Jest can only run these once it has compiled them: the first uses import() inside, the rest are modules.
const COMPILED_PACKAGES = ['@react-email/render', 'sanitize-html', 'htmlparser2', 'domhandler', 'domutils', 'dom-serializer', 'domelementtype', 'entities'];

module.exports = async () => ({
  ...(await createJestConfig(config)()),
  transformIgnorePatterns: [`/node_modules/(?!(${COMPILED_PACKAGES.join('|')})/)`, '^.+\\.module\\.(css|sass|scss)$']
});
