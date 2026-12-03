import { beforeEach, describe, expect, it, vi } from 'vitest';
import bridgeSource from '../../../public/zaka_bridge_for_mahjong.js?raw';
import vectors from '../../net/__tests__/fixtures/zaka_bridge_vectors.json';
import type { ZakaBridgeApi, ZakaTicket } from '../../types/zakaBridge';
import {
  buildZakaReturnUrl,
  getZakaEndResultDelayMs,
  isSupportedZakaTicket,
  isZakaTicketUsed,
  markZakaTicketUsed,
  restoreZakaResult,
  safeZakaReturnUrl,
} from '../zaka';

class MemoryStorage {
  private readonly values = new Map<string, string>();

  getItem(key: string): string | null {
    return this.values.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.values.set(key, String(value));
  }

  removeItem(key: string): void {
    this.values.delete(key);
  }

  clear(): void {
    this.values.clear();
  }
}

function hex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function bytesFromHex(value: string): Uint8Array {
  return Uint8Array.from(
    value.match(/.{2}/g) ?? [],
    (part) => Number.parseInt(part, 16),
  );
}

function installBridge(): ZakaBridgeApi {
  new Function(bridgeSource)();
  return (globalThis as typeof globalThis & { ZakaBridge: ZakaBridgeApi }).ZakaBridge;
}

describe('ZakaBridge v1 compatibility', () => {
  let bridge: ZakaBridgeApi;
  let storage: MemoryStorage;

  beforeEach(() => {
    vi.useRealTimers();
    storage = new MemoryStorage();
    (globalThis as typeof globalThis & { localStorage: Storage }).localStorage =
      storage as unknown as Storage;
    bridge = installBridge();
  });

  it('matches SHA-256, RFC HMAC, and both derived key vectors', () => {
    expect(hex(bridge._.sha256(bridge._.u8('abc')))).toBe(vectors.sha256_abc);
    expect(
      hex(bridge._.hmac(bridge._.u8('Jefe'), bridge._.u8('what do ya want for nothing?'))),
    ).toBe(vectors.hmac_rfc4231_case2);

    const key = bytesFromHex(vectors.key);
    expect(hex(bridge._.hmac(key, bridge._.u8('zmj1/ticket')))).toBe(
      vectors.ticketKey,
    );
    expect(hex(bridge._.hmac(key, bridge._.u8('zmj1/result')))).toBe(
      vectors.resultKey,
    );
  });

  it('accepts the signed ticket vector and rejects tampered and expired tickets', () => {
    vi.spyOn(Date, 'now').mockReturnValue(1790000600000);
    const read = bridge.readTicket(`?zk=${vectors.ticketToken}`);
    expect(read?.ok).toBe(true);
    if (!read?.ok) throw new Error('Ticket vector unexpectedly rejected');
    expect(read.ticket).toEqual(vectors.ticket);
    expect(isSupportedZakaTicket(read.ticket)).toBe(true);

    const last = vectors.ticketToken.slice(-1);
    const tampered = `${vectors.ticketToken.slice(0, -1)}${last === 'A' ? 'B' : 'A'}`;
    expect(bridge.readTicket(`?zk=${tampered}`)).toMatchObject({ ok: false });

    vi.spyOn(Date, 'now').mockReturnValue(vectors.ticket.exp + 1);
    expect(bridge.readTicket(`?zk=${vectors.ticketToken}`)).toMatchObject({
      ok: false,
      why: 'expired',
    });
  });

  it('creates the exact result token, return URL, and reloadable unsent record', () => {
    vi.spyOn(Date, 'now').mockReturnValue(1790000600000);
    const output = bridge.finish(vectors.ticket as ZakaTicket, {
      final: 31200,
      st: 'end',
      seats: ['me', 'a', 'p', 'n'],
      hands: 8,
    });
    expect(output.token).toBe(vectors.resultToken);
    expect(output.url).toBe(vectors.returnUrl);
    expect(output.result).toEqual(vectors.result);

    const stored = bridge.unsent();
    expect(stored).toEqual({
      token: vectors.resultToken,
      id: vectors.ticket.id,
      url: vectors.returnUrl,
    });
    expect(restoreZakaResult(bridge, stored!)).toMatchObject({
      final: 31200,
      st: 'end',
      hands: 8,
    });

    bridge.sent();
    expect(bridge.unsent()).toBeNull();
  });

  it('waits for the 60-second minimum before an end result can be created', () => {
    const ticket = { iat: 1790000000000 };
    expect(getZakaEndResultDelayMs(ticket, ticket.iat + 59999)).toBe(1);
    expect(getZakaEndResultDelayMs(ticket, ticket.iat + 60000)).toBe(0);
    expect(getZakaEndResultDelayMs(ticket, ticket.iat + 90000)).toBe(0);
  });

  it('validates the ticket table terms and only exposes HTTPS return links', () => {
    expect(isSupportedZakaTicket(vectors.ticket)).toBe(true);
    expect(isSupportedZakaTicket({ ...vectors.ticket, pts: 35000 })).toBe(false);
    expect(isSupportedZakaTicket({ ...vectors.ticket, fee: 0 })).toBe(false);
    expect(safeZakaReturnUrl('javascript:alert(1)')).toBeNull();
    expect(safeZakaReturnUrl('https://example.org/zaka')).toBe(
      'https://example.org/zaka',
    );
    expect(buildZakaReturnUrl(vectors.ticket.ret, vectors.resultToken)).toBe(
      vectors.returnUrl,
    );
  });

  it('remembers only opaque ticket ids so the same match cannot be started twice', () => {
    vi.spyOn(Date, 'now').mockReturnValue(1790000600000);
    expect(isZakaTicketUsed(vectors.ticket.id)).toBe(false);
    markZakaTicketUsed(vectors.ticket);
    expect(isZakaTicketUsed(vectors.ticket.id)).toBe(true);
    expect(storage.getItem('mahjong.zaka.used-tickets.v1')).not.toContain('Aya');
    expect(storage.getItem('mahjong.zaka.used-tickets.v1')).not.toContain('31200');
  });
});
