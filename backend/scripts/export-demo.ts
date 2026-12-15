import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { EVENTS } from '../../apps/web/src/data/events';

const catalog = EVENTS.map((event) => ({
  id: event.id,
  slug: event.slug,
  title: event.title,
  sectors: event.tiers.map((tier) => ({
    id: tier.id,
    name: tier.name,
    priceCents: Math.round(tier.price * 100),
    capacity: tier.status === 'sold_out' ? 0 : 100,
  })),
}));
writeFileSync('dist/demo-catalog.json', JSON.stringify(catalog));

type NationalEntry = {
  src?: string;
  alt?: string;
  displayTitle?: string;
  displayArtist?: string;
  kind?: string;
};

const editorial: Record<string, { slug?: string; displayTitle?: string; displayArtist?: string; photoSrc?: string; description?: string; alt?: string; isOriginal?: boolean }> = {};

for (const event of EVENTS) {
  const entry = {
    slug: event.slug,
    displayTitle: event.title,
    displayArtist: event.artist,
    photoSrc: event.image.photography?.src ?? event.image.photo,
    description: event.description[0],
    alt: event.image.photography?.alt ?? event.image.alt,
    isOriginal: true,
  };
  editorial[event.id] = entry;
  editorial[event.slug] = entry;
  editorial['title:' + event.title.trim().toLowerCase()] = entry;
}

try {
  const nationalPath = resolve(process.cwd(), '../apps/web/src/data/national-media.json');
  const raw = JSON.parse(readFileSync(nationalPath, 'utf8')) as Record<string, NationalEntry | true>;
  for (const [id, item] of Object.entries(raw)) {
    if (item && item !== true && typeof item === 'object') {
      editorial[id] = {
        displayTitle: item.displayTitle,
        displayArtist: item.displayArtist,
        photoSrc: typeof item.src === 'string' ? item.src : undefined,
        alt: item.alt,
      };
    }
  }
} catch {
  // En entornos sin national-media.json se conservan los 20 eventos base.
}

writeFileSync('dist/editorial-media.json', JSON.stringify(editorial));
console.log(`Snapshot DEMO de despliegue: ${catalog.length} propuestas y ${Object.keys(editorial).length} fichas editoriales.`);
