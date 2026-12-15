const loopback = new Set(['localhost', '127.0.0.1', '[::1]']);
const database = process.env.DATABASE_URL;
const cache = process.env.REDIS_URL;

if (process.env.AFORO_REQUIRE_INTEGRATION === '1' && (!database || !cache)) {
  throw new Error('La suite completa requiere DATABASE_URL y REDIS_URL locales.');
}

if (database) {
  const url = URL.parse(database);
  if (!url || !['postgres:', 'postgresql:'].includes(url.protocol) ||
      !loopback.has(url.hostname) || url.search || url.hash ||
      !/^\/[a-z][a-z0-9_]*_test$/.test(url.pathname)) {
    throw new Error('Usa PostgreSQL local con una base exclusiva terminada en _test.');
  }
}

if (cache) {
  const url = URL.parse(cache);
  if (!url || !['redis:', 'rediss:'].includes(url.protocol) || !loopback.has(url.hostname) || url.search || url.hash) {
    throw new Error('Usa Redis local para las pruebas de integración.');
  }
}
