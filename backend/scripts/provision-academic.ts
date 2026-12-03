/**
 * Aprovisionamiento académico idempotente de AFORO sobre PostgreSQL (Neon).
 *
 * 1. Cuentas académicas (comprador, organizador, operador de acceso) con hash Argon2id del propio Identity.
 * 2. Organización académica, membresías y roles mediante los casos de uso Organizations/PgOrganizations.
 * 3. Cartelera original (frontend/src/data/events.ts) publicada mediante el caso de uso StudioCatalog
 *    (recintos, borradores, imágenes, publicación, inventario y aforo), sin SQL paralelo a las reglas de negocio.
 * 4. Asignaciones de puerta del operador para cada sector publicado.
 *
 * Las contraseñas llegan solo por la variable de entorno AFORO_ACADEMIC_ACCOUNTS (JSON) desde el almacén protegido
 * de Windows. Este script nunca las imprime ni las escribe. La salida es un resumen sin secretos.
 */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Pool } from 'pg';
import { EVENTS, type AforoEvent } from '../../frontend/src/data/events';
import { AccountCrypto } from '../src/modules/identity/infrastructure/crypto';
import { Organizations } from '../src/modules/identity/application/organizations';
import { PgOrganizations } from '../src/modules/identity/infrastructure/organizations';
import { StudioCatalog } from '../src/modules/catalog/application/studio';
import { PgStudioCatalog } from '../src/modules/catalog/infrastructure/studio';
import { PgReservations } from '../src/modules/reservations/infrastructure/postgres';
import { PgGateAssignments } from '../src/modules/access/infrastructure/assignments';
import type { Transaction } from '../src/shared';

const ORGANIZATION = 'AFORO Demo Académico';
const GATE = 'Puerta Principal';
const dryRun = process.argv.includes('--dry-run');
const COLORS = ['#D8F36A', '#FF5538', '#7DD3FC', '#F5B83D', '#C084FC', '#34D399'];
const THEME: Record<string, string> = {
  'rock-indie': 'indie', 'cumbia-chicha': 'ritmo', electronica: 'electro', urbana: 'vertice',
  festivales: 'vertice', cultura: 'ritmo', fiestas: 'ritmo',
};
const MONTHS = ['ENE', 'FEB', 'MAR', 'ABR', 'MAY', 'JUN', 'JUL', 'AGO', 'SEP', 'OCT', 'NOV', 'DIC'];

function uuidFor(seed: string) {
  const h = createHash('sha256').update('aforo-academic:' + seed).digest('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`;
}
function mediaFile(publicPath: string | undefined) {
  if (!publicPath || !publicPath.startsWith('/img/') || publicPath.includes('..')) return undefined;
  try { return readFileSync(resolve(__dirname, '../../frontend/public' + publicPath)); } catch { return undefined; }
}
function sellable(event: AforoEvent) {
  return event.tiers.filter(tier => tier.status !== 'sold_out');
}

interface Account { role: 'BUYER' | 'ORGANIZER' | 'OPERATOR'; email: string; name: string; password: string }
function readAccounts(): Account[] {
  const raw = process.env.AFORO_ACADEMIC_ACCOUNTS;
  if (!raw) throw new Error('Falta AFORO_ACADEMIC_ACCOUNTS (JSON desde el almacén protegido).');
  const accounts = JSON.parse(raw) as Account[];
  const roles = new Set(accounts.map(a => a.role));
  if (accounts.length !== 3 || !['BUYER', 'ORGANIZER', 'OPERATOR'].every(r => roles.has(r as Account['role'])))
    throw new Error('Se requieren exactamente las cuentas BUYER, ORGANIZER y OPERATOR.');
  for (const a of accounts) if (a.password.length < 16 || !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(a.email))
    throw new Error('Cuenta académica inválida: ' + a.role);
  return accounts;
}

async function main() {
  const originals = EVENTS.filter(event => sellable(event).length > 0);
  const skipped = EVENTS.length - originals.length;
  if (dryRun) {
    console.log(JSON.stringify({ dryRun: true, originalEvents: EVENTS.length, publishable: originals.length, skippedAllSoldOut: skipped,
      sectors: originals.reduce((n, e) => n + sellable(e).length, 0), soldOutTiers: EVENTS.reduce((n, e) => n + e.tiers.length - sellable(e).length, 0) }));
    return;
  }
  if (!process.env.DATABASE_URL) throw new Error('Configura DATABASE_URL.');
  const accounts = readAccounts();
  const pool = new Pool({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 8000, max: 2 });
  const tx: Transaction = async run => {
    const db = await pool.connect();
    try {
      await db.query('BEGIN ISOLATION LEVEL READ COMMITTED');
      const value = await run(db);
      await db.query('COMMIT');
      return value;
    } catch (error) { await db.query('ROLLBACK'); throw error; } finally { db.release(); }
  };
  try {
    // 1. Cuentas académicas verificadas por aprovisionamiento administrativo (no por correo).
    const crypto = new AccountCrypto('provision-only-' + 'x'.repeat(32));
    const ids = new Map<Account['role'], string>();
    for (const account of accounts) {
      const hash = await crypto.hash(account.password);
      const { rows: [row] } = await pool.query(`INSERT INTO identity_users(id,email,display_name,password_hash,verified_at)
        VALUES ($1,$2,$3,$4,statement_timestamp()) ON CONFLICT (email) DO UPDATE SET
          password_hash=EXCLUDED.password_hash, display_name=EXCLUDED.display_name,
          verified_at=COALESCE(identity_users.verified_at,statement_timestamp()) RETURNING id`,
        [uuidFor('user:' + account.role), account.email.toLowerCase(), account.name, hash]);
      ids.set(account.role, String(row.id));
    }
    const organizer = ids.get('ORGANIZER')!;
    const operatorEmail = accounts.find(a => a.role === 'OPERATOR')!.email.toLowerCase();

    // 2. Organización y roles por los casos de uso existentes.
    const organizations = new Organizations(new PgOrganizations(pool, tx));
    const found = await pool.query('SELECT id FROM identity_organizations WHERE name=$1 ORDER BY id LIMIT 1', [ORGANIZATION]);
    let org = found.rows[0] ? String(found.rows[0].id) : (await organizations.create(organizer, ORGANIZATION)).id;
    await pool.query(`INSERT INTO identity_memberships(organization_id,user_id,role) VALUES ($1,$2,'ORGANIZER')
      ON CONFLICT (organization_id,user_id) DO NOTHING`, [org, organizer]);
    await organizations.require(org, organizer, 'ORGANIZER');
    const operator = await organizations.addOperator(org, organizer, operatorEmail);

    // 3. Cartelera original por el caso de uso de Studio.
    const studio = new StudioCatalog(new PgStudioCatalog(pool), tx, db => new PgStudioCatalog(db),
      (db, event, sectors) => new PgReservations(db).initializeCapacity(event, sectors), async () => undefined);
    const existing = await studio.list(org);
    const known = new Map(existing.events.map(event => [event.id, event]));
    const gates = new PgGateAssignments(pool);
    let created = 0, alreadyPublished = 0, assignments = 0;
    for (const event of originals) {
      const venueId = uuidFor('venue:' + event.venue + '|' + event.city + '|' + event.address);
      const eventId = uuidFor('event:' + event.id);
      await studio.saveVenue(org, venueId, { location: { name: event.venue, address: event.address, city: event.city,
        country: 'Perú', source: 'manual' }, type: 'Otro', reference: 'Recinto ficticio · DEMO académica',
        accesses: event.doors, services: '', notes: 'Recinto ficticio de demostración académica.' });
      const current = known.get(eventId);
      if (!current?.publishedEventId) {
        const photo = event.image.photography;
        const images: Record<string, string> = {};
        for (const [slot, path] of [['banner', photo?.src], ['cover', photo?.portrait]] as const) {
          const bytes = mediaFile(path);
          if (bytes) images[slot] = (await studio.uploadMedia(org, 'image/webp', bytes.toString('base64'))).id;
        }
        const sectors = sellable(event).map((tier, index) => ({ id: tier.id, name: tier.name, price: tier.price,
          capacity: 100, color: COLORS[index % COLORS.length] }));
        const day = event.startsAt.slice(0, 10);
        await studio.saveEvent(org, eventId, venueId, {
          name: event.title, date: day, time: event.startsAt.slice(11, 16), place: event.venue, venueId,
          venue: event.venue, status: 'Borrador', category: event.genre, artist: event.artist,
          slogan: event.kicker, description: event.description.join(' '), sectors, images,
          capacity: sectors.reduce((n, s) => n + s.capacity, 0), sold: 0, revenue: 0,
          theme: THEME[event.genre] ?? 'indie', day: day.slice(8, 10), month: MONTHS[Number(day.slice(5, 7)) - 1],
          academicDemo: 'DEMO académica: evento ficticio, sin venta oficial ni concierto confirmado.',
          originalId: event.id, originalSlug: event.slug, code: event.code,
        });
        await studio.publish(org, eventId);
        created++;
      } else alreadyPublished++;
      // 4. Puerta del operador para cada sector publicado del evento.
      for (const tier of sellable(event)) { await gates.create(org, operator, eventId, GATE, tier.id); assignments++; }
    }
    const { rows: [totals] } = await pool.query(`SELECT
      (SELECT count(*)::int FROM catalog_studio_events WHERE organization_id=$1 AND published_event_id IS NOT NULL) AS published,
      (SELECT count(*)::int FROM access_gate_assignments WHERE organization_id=$1) AS gates,
      (SELECT count(*)::int FROM identity_memberships WHERE organization_id=$1) AS memberships`, [org]);
    console.log(JSON.stringify({ organization: ORGANIZATION, originalEvents: EVENTS.length, publishable: originals.length,
      skippedAllSoldOut: skipped, createdNow: created, alreadyPublished, publishedTotal: totals.published,
      gateAssignmentsTouched: assignments, gateAssignmentsTotal: totals.gates, memberships: totals.memberships,
      accounts: accounts.map(a => ({ role: a.role, email: a.email })) }));
  } finally { await pool.end(); }
}
main().catch(error => { console.error('Falló el aprovisionamiento:', error?.code ?? error?.message ?? error); process.exitCode = 1; });
