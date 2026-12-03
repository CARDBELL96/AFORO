import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const directory=resolve(process.argv[2]??'dist');
const read=(path)=>readFile(resolve(directory,path),'utf8');
const [home,catalog,event,account,checkout,missing,robots,sitemap,headers]=await Promise.all([
  read('index.html'),read('eventos/index.html'),read('eventos/the-1975-aforo-sessions/index.html'),
  read('cuenta/registro/index.html'),read('checkout/index.html'),read('404.html'),
  read('robots.txt'),read('sitemap.xml'),read('_headers'),
]);
assert.match(home,/<meta property="og:title"/);
assert.match(catalog,/<title>Cartelera y exploración/);
assert.match(event,/<title>[^<]*The 1975/);
assert.match(event,/<meta name="robots" content="noindex, follow"/);
assert.doesNotMatch(event,/<script[^>]*application\/ld\+json/);
for(const page of [account,checkout,missing]){
  assert.match(page,/<meta name="robots" content="noindex, follow"/);
  assert.doesNotMatch(page,/<link rel="canonical"/);
}
assert.doesNotMatch(sitemap,/cuenta|checkout|compra|the-1975/);
const indexable=home.includes('name="robots" content="index, follow"');
if (indexable){
  assert.match(robots,/Sitemap: https:\/\//);
  assert.equal(sitemap.match(/<loc>/g)?.length,2);
  assert.match(catalog,/<link rel="canonical" href="https:[^"]+\/eventos"/);
}else{
  assert.match(robots,/Disallow: \//);
  assert.doesNotMatch(sitemap,/<loc>/);
}
assert.match(headers,/X-Robots-Tag: noindex/);
assert.match(headers,/Content-Security-Policy:/);
console.log('Metadatos estáticos, canonicals, sitemap y exclusiones verificados.');
