module.exports = {
  testEnvironment: 'node',
  testMatch: ['<rootDir>/tests/**/*.test.cjs'],
  collectCoverageFrom: ['dist/**/*.js', '!dist/server.js'],
  testTimeout: 30000,
};
