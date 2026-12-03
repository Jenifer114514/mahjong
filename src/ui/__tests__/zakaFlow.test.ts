// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  ZakaBridgeApi,
  ZakaFinishInput,
  ZakaResult,
  ZakaStoredResult,
  ZakaTicket,
} from '../../types/zakaBridge';

const peerConstructed = vi.hoisted(() => vi.fn());

vi.mock('peerjs', () => ({
  default: class PeerStub {
    constructor() {
      peerConstructed();
    }
    on() {}
    connect() {
      return { on() {}, send() {}, close() {}, open: false };
    }
    destroy() {}
  },
}));

const ticket: ZakaTicket = {
  v: 1,
  typ: 'start',
  id: 'ab1234567890cdef',
  iat: Date.now() - 120000,
  exp: Date.now() + 3600000,
  name: 'Aya',
  stake: 1000,
  fee: 200,
  pts: 25000,
  tier: 'BLITZ',
  ret: 'https://example.org/zaka/index.html',
  lang: 'en',
};

function createFakeBridge(initialTicket: ZakaTicket) {
  let pending: ZakaStoredResult | null = null;
  let lastResult: ZakaResult | null = null;
  const finish = vi.fn((usedTicket: ZakaTicket, input: ZakaFinishInput) => {
    const result: ZakaResult = {
      v: 1,
      typ: 'result',
      id: usedTicket.id,
      iat: usedTicket.iat,
      ts: Date.now(),
      start: usedTicket.pts,
      final: input.final,
      st: input.st,
      seats: input.seats,
      hands: input.hands,
    };
    const token = `result.${input.st}.${input.final}`;
    const url = usedTicket.ret
      ? `${usedTicket.ret}#zkr=${token}`
      : null;
    lastResult = result;
    pending = { id: usedTicket.id, token, url };
    return { token, url, result };
  });

  const bridge: ZakaBridgeApi = {
    readTicket: () => ({ ok: true, ticket: initialTicket }),
    finish,
    unsent: () => pending,
    sent: () => {
      pending = null;
    },
    _: {
      sha256: (message) => message,
      hmac: (_key, message) => message,
      sign: () => '',
      open: (_kind, token) =>
        token && lastResult
          ? { ok: true, obj: lastResult }
          : { ok: false, why: 'format' },
      u8: (value) => new TextEncoder().encode(value),
      b64: () => '',
    },
  };

  return { bridge, finish, getPending: () => pending };
}

async function bootZakaApp(): Promise<HTMLElement> {
  document.body.innerHTML = '<div id="app"></div>';
  history.replaceState({}, '', '/?zk=test-ticket');
  vi.resetModules();
  await import('../../main');
  return document.getElementById('app') as HTMLElement;
}

describe('Zaka ticket game flow', () => {
  beforeEach(() => {
    window.dispatchEvent(new Event('beforeunload'));
    localStorage.clear();
    vi.useRealTimers();
    peerConstructed.mockClear();
    document.body.classList.remove('is-zaka-mode');
    document.documentElement.lang = 'ja';
  });

  afterEach(() => {
    window.dispatchEvent(new Event('beforeunload'));
    delete window.ZakaBridge;
    history.replaceState({}, '', '/');
    localStorage.clear();
  });

  it('falls back to the normal lobby with a warning when a ticket is invalid', async () => {
    const fake = createFakeBridge(ticket);
    window.ZakaBridge = {
      ...fake.bridge,
      readTicket: () => ({ ok: false, why: 'sig' }),
    };
    const root = await bootZakaApp();

    expect(root.querySelector('.zaka-start-screen')).toBeNull();
    expect(root.querySelector('.zaka-invalid-warning')?.textContent).toContain(
      'This Zaka ticket is unavailable',
    );
    expect(root.querySelector('.app-shell')).not.toBeNull();
  });

  it('starts a 25,000-point local game from a valid English ticket without network lobby UI', async () => {
    const fake = createFakeBridge(ticket);
    window.ZakaBridge = fake.bridge;
    const root = await bootZakaApp();

    expect(document.documentElement.lang).toBe('en');
    expect(document.body.classList.contains('is-zaka-mode')).toBe(true);
    expect(root.querySelector('.zaka-start-screen')?.textContent).toContain('Table fee');
    expect(root.querySelector('.zaka-invalid-warning')).toBeNull();
    expect(root.querySelector('.lobby-entry')).toBeNull();

    const choices = Array.from(root.querySelectorAll<HTMLButtonElement>('.zaka-choice'));
    choices.find((button) => button.dataset.value === '3')?.click();
    choices.find((button) => button.dataset.value === 'hanchan')?.click();
    root.querySelector<HTMLButtonElement>('.zaka-start-button')?.click();

    await vi.waitFor(() => {
      expect(root.querySelector('.table-felt')).not.toBeNull();
    });
    expect(root.textContent).toContain('Stake 1,000');
    expect(root.textContent).toContain('Table fee 200');
    expect(root.querySelector('.zaka-status-banner')?.textContent).toContain('25,000');
    expect(root.querySelector('.console-scores')?.textContent).toContain('25000');
    expect(root.textContent).not.toContain('Permanent rooms');
    expect(peerConstructed).not.toHaveBeenCalled();
    expect(localStorage.getItem('mahjong.zaka.used-tickets.v1')).toContain(ticket.id);
  });

  it('confirms a mid-game leave, creates one quit result, and restores it until explicitly sent', async () => {
    const fake = createFakeBridge(ticket);
    window.ZakaBridge = fake.bridge;
    const root = await bootZakaApp();
    root.querySelector<HTMLButtonElement>('.zaka-start-button')?.click();
    await vi.waitFor(() => expect(root.querySelector('.table-felt')).not.toBeNull());

    root.querySelector<HTMLButtonElement>('.table-chrome-leave')?.click();
    expect(root.querySelector('.zaka-leave-confirm-modal')?.textContent).toContain('Leave your seat?');
    root.querySelector<HTMLButtonElement>('.zaka-leave-seat-button')?.click();

    expect(fake.finish).toHaveBeenCalledOnce();
    expect(fake.finish.mock.calls[0]?.[1]).toMatchObject({
      final: 25000,
      st: 'quit',
      hands: 1,
    });
    expect(fake.finish.mock.calls[0]?.[1].seats).toHaveLength(4);
    expect(root.querySelector('.zaka-result-backdrop')?.textContent).toContain('Result for Zaka');
    const firstCode = root.querySelector<HTMLTextAreaElement>('.zaka-result-code')?.value;
    expect(firstCode).toContain('result.quit');
    expect(fake.getPending()?.id).toBe(ticket.id);

    window.dispatchEvent(new Event('beforeunload'));
    const reloadedRoot = await bootZakaApp();
    expect(reloadedRoot.querySelector<HTMLTextAreaElement>('.zaka-result-code')?.value).toBe(firstCode);
    expect(reloadedRoot.querySelector('.zaka-back-button')).not.toBeNull();

    reloadedRoot.querySelector<HTMLButtonElement>('.zaka-sent-button')?.click();
    expect(fake.getPending()).toBeNull();
    expect(reloadedRoot.querySelector('.zaka-result-backdrop')?.textContent).toContain('Handoff recorded');
    expect(reloadedRoot.querySelector('.zaka-result-code')).toBeNull();
    expect(fake.finish).toHaveBeenCalledOnce();
  });

});
