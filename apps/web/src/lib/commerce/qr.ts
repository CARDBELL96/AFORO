import qrcode from 'qrcode-generator';
import type { AforoEvent } from '../../data/events';
import type { WalletTicket } from './contracts';
import { ticketToken } from './wallet';

export function qrGeometry(token: string) {
  const qr = qrcode(0, 'M');
  qr.addData(token, 'Byte');
  qr.make();
  const count = qr.getModuleCount();
  const size = count + 8;
  let path = '';
  for (let y = 0; y < count; y++) {
    for (let x = 0; x < count; x++) {
      if (qr.isDark(y, x)) path += `M${x + 4},${y + 4}h1v1h-1z`;
    }
  }
  return {
    size,
    path,
    dark: (x: number, y: number) => x >= 4 && y >= 4 && x < count + 4 && y < count + 4 && qr.isDark(y - 4, x - 4),
  };
}

export function escapeXml(value: string) {
  return value.replace(
    /[&<>"']/g,
    (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[char]!),
  );
}

export function splitTicketDateTime(ticket: Pick<WalletTicket, 'startsAt' | 'dateFormatted'>): {
  dateLabel: string;
  timeLabel: string;
} {
  if (ticket.startsAt) {
    const ms = Date.parse(ticket.startsAt);
    if (!Number.isNaN(ms)) {
      const date = new Date(ms);
      const day = date.toLocaleDateString('es-PE', { day: '2-digit', timeZone: 'America/Lima' });
      const month = date
        .toLocaleDateString('es-PE', { month: 'short', timeZone: 'America/Lima' })
        .replace('.', '')
        .toUpperCase();
      const year = date.toLocaleDateString('es-PE', { year: 'numeric', timeZone: 'America/Lima' });
      const timeLabel = date.toLocaleTimeString('es-PE', {
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
        timeZone: 'America/Lima',
      });
      return { dateLabel: `${day} ${month} · ${year}`, timeLabel };
    }
  }
  const raw = (ticket.dateFormatted || '').trim();
  const parts = raw.split(/\s*[·•,]\s*/);
  if (parts.length >= 2) {
    const last = parts[parts.length - 1]!;
    if (/\d{1,2}:\d{2}|a\.\s*m\.|p\.\s*m\.|h$/i.test(last)) {
      return { dateLabel: parts.slice(0, -1).join(' · '), timeLabel: last };
    }
  }
  return { dateLabel: raw || 'Por confirmar', timeLabel: 'Ver ficha' };
}

/** Devuelve el acceso o puerta únicamente si está definido en el evento o boleto; nunca inventa datos. */
export function resolveTicketGate(ticket: WalletTicket, event?: AforoEvent): string | undefined {
  const fromTicket = (ticket as WalletTicket & { gate?: string; accessGate?: string }).accessGate
    ?? (ticket as WalletTicket & { gate?: string }).gate;
  if (fromTicket && fromTicket.trim()) return fromTicket.trim();
  if (event?.doors && event.doors.trim()) {
    const trimmed = event.doors.trim();
    return /^puertas?\b/i.test(trimmed) ? trimmed : `Puertas ${trimmed}`;
  }
  return undefined;
}

export interface TicketSvgOptions {
  live?: boolean;
  gate?: string;
  statusLabel?: string;
}

export function ticketSvg(ticket: WalletTicket, imageData = '', options: TicketSvgOptions = {}) {
  const { size, path } = qrGeometry(ticketToken(ticket));
  const { dateLabel, timeLabel } = splitTicketDateTime(ticket);
  const isLive = Boolean(options.live);
  const statusRaw = String(ticket.status || '').toUpperCase();
  const isUsed = statusRaw === 'USADA_DEMO' || statusRaw === 'USED';
  const isCancelled = statusRaw === 'CANCELLED' || statusRaw === 'CANCELADA';
  const isInvalid = statusRaw === 'INVALID' || statusRaw === 'REVOKED' || statusRaw === 'INVALIDA';

  const statusText =
    options.statusLabel ??
    (isUsed
      ? 'Utilizada'
      : isCancelled
        ? 'Cancelada'
        : isInvalid
          ? 'Inválida'
          : isLive
            ? 'Entrada válida'
            : 'Demostración local');

  const statusBg = isUsed
    ? '#2a2e37'
    : isCancelled || isInvalid
      ? '#4a1c22'
      : '#133524';
  const statusInk = isUsed
    ? '#c7cad1'
    : isCancelled || isInvalid
      ? '#ffb3bc'
      : '#5ce09e';

  const photo = ticket.image?.photography;
  const credit = photo?.credit;
  const gate = options.gate?.trim();

  const titleLines = (ticket.eventTitle || ticket.artist || 'Evento AFORO').match(/.{1,34}(\s|$)/g)?.slice(0, 2) ?? [
    ticket.eventTitle,
  ];
  const venueLine = `${ticket.venue}${ticket.city ? ` · ${ticket.city}` : ''}`.slice(0, 58);

  const footerNotice = isLive
    ? 'QR firmado Ed25519 · Verificable en AFORO Access. No compartas este código.'
    : 'Simulación académica · Sin venta oficial ni validez de ingreso.';

  return `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="1240" viewBox="0 0 800 1240">
  <metadata>${escapeXml(
    credit
      ? `${credit.source} | ${credit.licenseUrl} | ${credit.changes} | ${
          photo!.kind === 'environment' ? 'Foto ambiental; no representa al artista' : 'Foto de archivo'
        }`
      : isLive
        ? 'AFORO Digital Wallet'
        : 'AFORO DEMO',
  )}</metadata>
  <defs>
    <clipPath id="cover-clip"><rect x="24" y="24" width="752" height="300" rx="20"/></clipPath>
    <linearGradient id="cover-fade" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#111318" stop-opacity="0.08"/>
      <stop offset="100%" stop-color="#111318" stop-opacity="0.62"/>
    </linearGradient>
  </defs>
  <rect width="800" height="1240" fill="#0b0c10"/>
  <rect x="24" y="24" width="752" height="1192" rx="24" fill="#14161b" stroke="#282c36" stroke-width="2"/>
  <g clip-path="url(#cover-clip)">
    <rect x="24" y="24" width="752" height="300" fill="#1c1f27"/>
    ${imageData ? `<image href="${escapeXml(imageData)}" x="24" y="24" width="752" height="300" preserveAspectRatio="xMidYMid slice"/>` : ''}
    <rect x="24" y="24" width="752" height="300" fill="url(#cover-fade)"/>
  </g>
  <g transform="translate(56, 356)">
    <rect x="0" y="7" width="3.5" height="10" rx="1.75" fill="#ff5538"/>
    <rect x="6" y="3" width="3.5" height="18" rx="1.75" fill="#ff5538"/>
    <rect x="12" y="0" width="3.5" height="24" rx="1.75" fill="#ff5538"/>
    <rect x="18" y="4" width="3.5" height="16" rx="1.75" fill="#ff5538"/>
    <rect x="24" y="8" width="3.5" height="8" rx="1.75" fill="#ff5538"/>
    <text x="38" y="19" font-family="system-ui, -apple-system, sans-serif" font-size="24" font-weight="800" letter-spacing="-0.5" fill="#ff5538">aforo</text>
  </g>
  <rect x="556" y="352" width="188" height="32" rx="16" fill="${statusBg}"/>
  <text x="650" y="373" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-size="14" font-weight="700" fill="${statusInk}">${escapeXml(statusText)}</text>
  ${titleLines
    .map(
      (line, idx) =>
        `<text x="56" y="${426 + idx * 38}" font-family="system-ui, -apple-system, sans-serif" font-size="32" font-weight="800" fill="#f4f0e8">${escapeXml(
          line.trim(),
        )}</text>`,
    )
    .join('')}
  <text x="56" y="${426 + titleLines.length * 38 + 4}" font-family="system-ui, -apple-system, sans-serif" font-size="18" fill="#a2a6b3">${escapeXml(
    venueLine,
  )}</text>
  <line x1="56" y1="518" x2="744" y2="518" stroke="#262a33" stroke-width="1"/>
  <text x="56" y="548" font-family="system-ui, -apple-system, sans-serif" font-size="12" font-weight="700" letter-spacing="1.2" fill="#8b909e">FECHA</text>
  <text x="56" y="576" font-family="system-ui, -apple-system, sans-serif" font-size="20" font-weight="700" fill="#f4f0e8">${escapeXml(dateLabel)}</text>
  <text x="424" y="548" font-family="system-ui, -apple-system, sans-serif" font-size="12" font-weight="700" letter-spacing="1.2" fill="#8b909e">HORA</text>
  <text x="424" y="576" font-family="system-ui, -apple-system, sans-serif" font-size="20" font-weight="700" fill="#f4f0e8">${escapeXml(timeLabel)}</text>
  <text x="56" y="622" font-family="system-ui, -apple-system, sans-serif" font-size="12" font-weight="700" letter-spacing="1.2" fill="#8b909e">SECTOR</text>
  <text x="56" y="650" font-family="system-ui, -apple-system, sans-serif" font-size="20" font-weight="700" fill="#f4f0e8">${escapeXml(ticket.zoneName)}</text>
  ${
    gate
      ? `<text x="424" y="622" font-family="system-ui, -apple-system, sans-serif" font-size="12" font-weight="700" letter-spacing="1.2" fill="#8b909e">ACCESO</text>
  <text x="424" y="650" font-family="system-ui, -apple-system, sans-serif" font-size="20" font-weight="700" fill="#f4f0e8">${escapeXml(gate)}</text>`
      : `<text x="424" y="622" font-family="system-ui, -apple-system, sans-serif" font-size="12" font-weight="700" letter-spacing="1.2" fill="#8b909e">TITULAR</text>
  <text x="424" y="650" font-family="system-ui, -apple-system, sans-serif" font-size="19" font-weight="700" fill="#f4f0e8">${escapeXml(ticket.holderName.slice(0, 28))}</text>`
  }
  <text x="56" y="688" font-family="system-ui, -apple-system, sans-serif" font-size="13" fill="#9ea3b0">${escapeXml(
    gate ? `Titular: ${ticket.holderName} · ` : '',
  )}ID: ${escapeXml(ticket.ticketId)} · ${ticket.pricePaid === 0 ? 'Ingreso libre' : `S/ ${ticket.pricePaid.toFixed(2)}`}</text>
  <circle cx="24" cy="722" r="16" fill="#0b0c10"/>
  <circle cx="776" cy="722" r="16" fill="#0b0c10"/>
  <path d="M52 722H748" stroke="#343946" stroke-width="2" stroke-dasharray="9 9"/>
  <rect x="210" y="756" width="380" height="380" rx="20" fill="#ffffff"/>
  <svg x="226" y="772" width="348" height="348" viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges">
    <rect width="${size}" height="${size}" fill="#ffffff"/>
    <path d="${path}" fill="#000000"/>
  </svg>
  <text x="400" y="1166" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-size="14" fill="#c7cad1">${escapeXml(
    footerNotice,
  )}</text>
  <text x="400" y="1192" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-size="12" fill="#8b909e">${escapeXml(
    credit ? `Fotografía: ${credit.author} · ${credit.license}` : 'AFORO · Plataforma de entradas',
  )}</text>
</svg>`;
}
