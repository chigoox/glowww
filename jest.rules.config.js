// Tests of the access rules themselves. They need the Firebase emulator, so they
// run apart from `npm test`: npm run test:rules
module.exports = {
  testEnvironment: 'node',
  testMatch: ['<rootDir>/__tests__/rules/*.rules.js'],
  transform: {},
  testTimeout: 20000,
  verbose: true
};
