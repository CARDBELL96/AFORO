module.exports = {
  testEnvironment: 'node',
  testMatch: ['<rootDir>/tests/**/*.test.cjs'],
  collectCoverageFrom: ['dist/**/*.js'],
  coverageReporters: ['text', 'html', 'json', 'json-summary', 'lcovonly'],
  setupFiles: ['<rootDir>/tests/local-services.cjs'],
  testTimeout: 30000,
};
