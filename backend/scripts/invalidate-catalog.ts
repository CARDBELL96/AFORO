import { invalidateConfiguredCatalog } from '../src/modules/catalog/infrastructure/redis';

void invalidateConfiguredCatalog().then(invalidated => {
  console.log(invalidated ? 'Proyección de catálogo invalidada.' : 'Catálogo sin Redis configurado.');
}).catch(error => { console.error(error.message); process.exitCode = 1; });
