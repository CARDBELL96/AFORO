const { once } = require('node:events');
const sharp = require('sharp');

const { buildEventSocialMeta } = require('../dist/modules/catalog/application/social-meta');
const { renderEventOgImage, clearOgImageCache } = require('../dist/modules/catalog/infrastructure/og-image');
const { renderMail, renderInvitationMail } = require('../dist/modules/identity/infrastructure/mail');
const { httpServer } = require('../dist/http');
const { spec } = require('../dist/openapi');

const VAGUENS_EVENT = {
  id: 'demo-f2-los-vaguens',
  slug: 'los-vaguens',
  title: 'Los Vaguens',
  startsOn: '2026-12-28',
  time: '21:00',
  artist: 'Los Vaguens',
  description: 'Una noche de guitarras crudas y sonido independiente en Barranco.',
  category: 'rock-indie',
  demo: true,
  originalSlug: 'los-vaguens',
  venue: { name: 'Sargento Pimienta', city: 'Lima' },
  sectors: [{ id: 'general', name: 'General', priceCents: 6500, capacity: 150, available: 90 }],
};

describe('Social Sharing, Open Graph 1200×630 y Correos con Identidad', () => {
  afterEach(() => clearOgImageCache());

  it('construye metadatos sociales, invalida versionHash ante cambios y bloquea SSRF', () => {
    const overlays = new Map([
      [
        'los-vaguens',
        {
          displayTitle: 'Los Vaguens',
          displayArtist: 'Los Vaguens',
          photoSrc: '/img/events/photography/los-vaguens-underground-wide-1280.webp',
          alt: 'Los Vaguens en vivo',
        },
      ],
    ]);

    const meta1 = buildEventSocialMeta(VAGUENS_EVENT, overlays);
    expect(meta1.pageTitle).toBe('Los Vaguens | AFORO');
    expect(meta1.coverSource).toEqual({
      kind: 'static',
      path: '/img/events/photography/los-vaguens-underground-wide-1280.webp',
    });

    // Cambiar nombre o portada cambia versionHash automáticamente
    const meta2 = buildEventSocialMeta({ ...VAGUENS_EVENT, title: 'Los Vaguens · Nueva Fecha', startsOn: '2026-12-30' }, overlays);
    expect(meta2.version).not.toBe(meta1.version);

    // Anti-SSRF: URLs externas, IPs internas o traversal se rechazan
    const maliciousOverlays = new Map([
      [
        'los-vaguens',
        {
          photoSrc: 'http://169.254.169.254/latest/meta-data/',
        },
      ],
    ]);
    const safeMeta = buildEventSocialMeta(
      { ...VAGUENS_EVENT, images: { cover: 'https://evil.example/ssrf.png', banner: '../../../etc/passwd' } },
      maliciousOverlays,
    );
    expect(safeMeta.coverSource).toEqual({ kind: 'none' });
  });

  it('genera imagen social JPEG real de 1200×630 optimizada para WhatsApp/OG', async () => {
    const overlays = new Map([
      [
        'los-vaguens',
        {
          displayTitle: 'Los Vaguens',
          displayArtist: 'Los Vaguens',
          photoSrc: '/img/events/photography/los-vaguens-underground-wide-1280.webp',
        },
      ],
    ]);
    const meta = buildEventSocialMeta(VAGUENS_EVENT, overlays);
    const jpeg = await renderEventOgImage(meta);
    const info = await sharp(jpeg).metadata();
    expect(info.format).toBe('jpeg');
    expect(info.width).toBe(1200);
    expect(info.height).toBe(630);
    expect(jpeg.length).toBeGreaterThan(15_000);
    expect(jpeg.length).toBeLessThan(350_000);
  });

  it('sirve /api/v1/catalog/meta y /api/v1/catalog/og-image solo para publicados y rechaza borradores/traversal', async () => {
    const server = httpServer(
      {
        catalog: { events: async () => [], metrics: () => ({ enabled: false }) },
        identity: { authorize: () => '', session: () => ({ token: '' }) },
        accounts: undefined,
        reservations: {},
        approve: async () => ({}),
        wallet: async () => [],
        access: {},
        published: async () => [VAGUENS_EVENT],
      },
      spec,
    );
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const port = server.address().port;
    try {
      const metaRes = await fetch(`http://127.0.0.1:${port}/api/v1/catalog/meta?slug=los-vaguens`);
      expect(metaRes.status).toBe(200);
      const meta = await metaRes.json();
      expect(meta.slug).toBe('los-vaguens');
      expect(meta.version).toMatch(/^[A-Za-z0-9_-]{12}$/);

      const draftRes = await fetch(`http://127.0.0.1:${port}/api/v1/catalog/meta?slug=borrador-privado`);
      expect(draftRes.status).toBe(404);

      const badSlug = await fetch(`http://127.0.0.1:${port}/api/v1/catalog/og-image?slug=../secret`);
      expect(badSlug.status).toBe(400);

      const imgRes = await fetch(`http://127.0.0.1:${port}/api/v1/catalog/og-image?slug=los-vaguens&v=${meta.version}`);
      expect(imgRes.status).toBe(200);
      expect(imgRes.headers.get('content-type')).toBe('image/jpeg');
      expect(imgRes.headers.get('cache-control')).toContain('immutable');
      const bytes = Buffer.from(await imgRes.arrayBuffer());
      const dims = await sharp(bytes).metadata();
      expect(dims.width).toBe(1200);
      expect(dims.height).toBe(630);
    } finally {
      server.close();
    }
  });

  it('genera correos HTML y texto con identidad visual unificada para Web y Studio', () => {
    const verify = renderMail('verify', '482910', 'https://aforo.tech');
    expect(verify.html).toContain('aforo');
    expect(verify.html).toContain('482910');
    expect(verify.html).toContain('#FF5538');
    expect(verify.text).toContain('482910');

    const invite = renderInvitationMail('https://studio.aforo.tech', 'token-ejemplo-123');
    expect(invite.html).toContain('STUDIO');
    expect(invite.html).toContain('https://studio.aforo.tech/#invitation=token-ejemplo-123');
    expect(invite.text).toContain('https://studio.aforo.tech/#invitation=token-ejemplo-123');
  });

  if (process.env.DATABASE_URL) {
    it('actualiza dinámicamente metadatos e imagen OG 1200×630 al publicar, editar y archivar un evento en PostgreSQL + Redis', async () => {
      const { randomBytes, randomUUID } = require('node:crypto');
      const { Pool } = require('pg');
      const { migrate } = require('../dist/db/deploy');
      const { createCore } = require('../dist/core');
      const { RedisCatalogCache } = require('../dist/modules/catalog/infrastructure/redis');

      const schema = 'og_dyn_' + randomBytes(5).toString('hex');
      const admin = new Pool({ connectionString: process.env.DATABASE_URL });
      const pool = new Pool({ connectionString: process.env.DATABASE_URL, options: '-c search_path=' + schema });
      const cache = process.env.REDIS_URL
        ? new RedisCatalogCache(process.env.REDIS_URL, `aforo:catalog:v1:${schema}:events`, 30)
        : undefined;
      if (cache) await cache.connect();

      let server;
      try {
        await admin.query('CREATE SCHEMA ' + schema);
        await migrate(pool);
        const core = createCore(pool, 'test-secret-035-dynamic-og-minimum-32-bytes', undefined, cache);
        server = httpServer(core, spec);
        server.listen(0, '127.0.0.1');
        await once(server, 'listening');
        const port = server.address().port;

        // Crear organización, recinto, portada real PNG en catalog_media y borrador
        const orgId = randomUUID();
        await pool.query('INSERT INTO identity_organizations(id, name) VALUES ($1, $2)', [orgId, 'Org OG Test']);
        const pngCover = await sharp({
          create: { width: 640, height: 360, channels: 3, background: { r: 190, g: 55, b: 40 } },
        }).png().toBuffer();
        const uploaded = await core.studio.uploadMedia(orgId, 'image/png', pngCover.toString('base64'));
        const venue = await core.studio.saveVenue(orgId, undefined, {
          name: 'Auditorio Dinámico',
          location: { name: 'Auditorio Dinámico', city: 'Ayacucho', address: 'Jr. 28 de Julio 100' },
        });
        const draft = await core.studio.saveEvent(orgId, undefined, venue.id, {
          name: 'Concierto Dinámico Inicial',
          artist: 'Banda Dinámica',
          date: '2026-12-29',
          time: '20:30',
          venueId: venue.id,
          category: 'rock-indie',
          description: 'Primera versión del evento publicado.',
          images: { cover: uploaded.id, banner: uploaded.id },
          sectors: [{ id: 'general', name: 'General', price: 50, capacity: 100 }],
        });

        // 1. Borrador NO expuesto (404)
        const draftSlug = 'studio-' + draft.id;
        const rDraft = await fetch(`http://127.0.0.1:${port}/api/v1/catalog/meta?slug=${draftSlug}`);
        expect(rDraft.status).toBe(404);

        // 2. Publicar -> 200 + JPEG 1200x630
        const pub = await core.studio.publish(orgId, draft.id);
        const publishedSlug = pub.eventId;
        const rMeta1 = await fetch(`http://127.0.0.1:${port}/api/v1/catalog/meta?slug=${publishedSlug}`);
        expect(rMeta1.status).toBe(200);
        const meta1 = await rMeta1.json();
        expect(meta1.title).toBe('Concierto Dinámico Inicial');

        const rImg1 = await fetch(`http://127.0.0.1:${port}/api/v1/catalog/og-image?slug=${publishedSlug}&v=${meta1.version}`);
        expect(rImg1.status).toBe(200);
        const buf1 = Buffer.from(await rImg1.arrayBuffer());
        const dim1 = await sharp(buf1).metadata();
        expect(dim1.width).toBe(1200);
        expect(dim1.height).toBe(630);

        // 3. Simular edición de título y descripción + invalidación de caché -> nuevo versionHash y nueva imagen
        await pool.query(
          `UPDATE catalog_studio_events
             SET details = jsonb_set(jsonb_set(details, '{name}', '"Concierto Dinámico Editado"'), '{description}', '"Descripción actualizada."')
           WHERE id = $1`,
          [draft.id],
        );
        if (cache) await cache.invalidate();
        clearOgImageCache();

        const rMeta2 = await fetch(`http://127.0.0.1:${port}/api/v1/catalog/meta?slug=${publishedSlug}`);
        expect(rMeta2.status).toBe(200);
        const meta2 = await rMeta2.json();
        expect(meta2.title).toBe('Concierto Dinámico Editado');
        expect(meta2.version).not.toBe(meta1.version);

        const rImg2 = await fetch(`http://127.0.0.1:${port}/api/v1/catalog/og-image?slug=${publishedSlug}&v=${meta2.version}`);
        expect(rImg2.status).toBe(200);
        const buf2 = Buffer.from(await rImg2.arrayBuffer());
        expect(buf2.equals(buf1)).toBe(false);

        // 4. Archivar evento -> deja de estar expuesto (404)
        await core.studio.setLifecycle(orgId, draft.id, 'archive');
        const rArchived = await fetch(`http://127.0.0.1:${port}/api/v1/catalog/meta?slug=${publishedSlug}`);
        expect(rArchived.status).toBe(404);
      } finally {
        if (server) server.close();
        if (cache) cache.close();
        await pool.end();
        await admin.query('DROP SCHEMA IF EXISTS ' + schema + ' CASCADE');
        await admin.end();
      }
    });
  }
});
