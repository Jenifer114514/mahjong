import type {
  ZakaBridgeApi,
  ZakaLanguage,
  ZakaResultStatus,
  ZakaStoredResult,
  ZakaTicket,
} from '../types/zakaBridge';

const USED_TICKETS_KEY = 'mahjong.zaka.used-tickets.v1';
const MAX_REMEMBERED_TICKETS = 512;
export const ZAKA_END_RESULT_MIN_AGE_MS = 60000;

export function getZakaEndResultDelayMs(
  ticket: Pick<ZakaTicket, 'iat'>,
  now = Date.now(),
): number {
  return Math.max(0, ticket.iat + ZAKA_END_RESULT_MIN_AGE_MS - now);
}

const TIERS: Record<string, { stake: number; fee: number }> = {
  JOKER: { stake: 500, fee: 100 },
  BLITZ: { stake: 1000, fee: 200 },
  PHANTOM: { stake: 2000, fee: 400 },
  NEXUS: { stake: 5000, fee: 1000 },
  APEX: { stake: 10000, fee: 2000 },
};

export interface RestoredZakaResult {
  id: string;
  token: string;
  url: string | null;
  final: number | null;
  st: ZakaResultStatus | null;
  hands: number | null;
}

interface UsedTicketEntry {
  id: string;
  exp: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

export function isSupportedZakaTicket(value: unknown): value is ZakaTicket {
  if (!isRecord(value)) return false;
  const tier = typeof value.tier === 'string' ? TIERS[value.tier] : undefined;
  return (
    value.v === 1 &&
    value.typ === 'start' &&
    typeof value.id === 'string' &&
    /^[0-9a-f]{16}$/i.test(value.id) &&
    Number.isFinite(value.iat) &&
    Number.isFinite(value.exp) &&
    Number(value.iat) <= Date.now() + 120000 &&
    Number(value.exp) > Number(value.iat) &&
    Number(value.exp) > Date.now() &&
    typeof value.name === 'string' &&
    Array.from(value.name).length <= 16 &&
    Boolean(tier) &&
    value.stake === tier?.stake &&
    value.fee === tier?.fee &&
    value.pts === 25000 &&
    typeof value.ret === 'string' &&
    (value.ret === '' || isHttpsUrl(value.ret)) &&
    (value.lang === 'ja' || value.lang === 'en')
  );
}

function isHttpsUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password;
  } catch {
    return false;
  }
}

/** Only HTTPS return links from the signed ticket are exposed as navigation targets. */
export function safeZakaReturnUrl(value: string | null | undefined): string | null {
  if (typeof value !== 'string' || !isHttpsUrl(value)) return null;
  return value;
}

export function buildZakaReturnUrl(
  returnAddress: string | null | undefined,
  token: string,
): string | null {
  const base = safeZakaReturnUrl(returnAddress);
  if (!base) return null;
  return `${base}${base.includes('#') ? '&' : '#'}zkr=${token}`;
}

export function getZakaLanguage(ticket: Pick<ZakaTicket, 'lang'>): ZakaLanguage {
  return ticket.lang === 'en' ? 'en' : 'ja';
}

export function restoreZakaResult(
  bridge: ZakaBridgeApi,
  stored: ZakaStoredResult,
): RestoredZakaResult {
  let final: number | null = null;
  let st: ZakaResultStatus | null = null;
  let hands: number | null = null;
  try {
    const opened = bridge._.open('result', stored.token);
    if (opened.ok && isRecord(opened.obj)) {
      if (opened.obj.id === stored.id && opened.obj.typ === 'result') {
        final = typeof opened.obj.final === 'number' ? opened.obj.final : null;
        st = opened.obj.st === 'quit' || opened.obj.st === 'end' ? opened.obj.st : null;
        hands = typeof opened.obj.hands === 'number' ? opened.obj.hands : null;
      }
    }
  } catch {
    // The result code remains usable even if this bridge version cannot decode it.
  }
  return {
    id: stored.id,
    token: stored.token,
    url: safeZakaReturnUrl(stored.url),
    final,
    st,
    hands,
  };
}

function readUsedTickets(now = Date.now()): UsedTicketEntry[] {
  try {
    const raw = localStorage.getItem(USED_TICKETS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (entry): entry is UsedTicketEntry =>
        isRecord(entry) &&
        typeof entry.id === 'string' &&
        Number.isFinite(entry.exp) &&
        Number(entry.exp) >= now,
    );
  } catch {
    return [];
  }
}

export function isZakaTicketUsed(id: string, now = Date.now()): boolean {
  return readUsedTickets(now).some((entry) => entry.id === id);
}

/** Store only opaque ticket IDs and expiry timestamps; never persist player names or scores. */
export function markZakaTicketUsed(ticket: Pick<ZakaTicket, 'id' | 'exp'>): void {
  try {
    const entries = readUsedTickets().filter((entry) => entry.id !== ticket.id);
    entries.push({ id: ticket.id, exp: ticket.exp });
    localStorage.setItem(
      USED_TICKETS_KEY,
      JSON.stringify(entries.slice(-MAX_REMEMBERED_TICKETS)),
    );
  } catch {
    // The in-memory guard still prevents duplicate finish() calls for this page session.
  }
}
