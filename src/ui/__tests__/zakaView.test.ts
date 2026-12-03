// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ZakaTicket } from '../../types/zakaBridge';
import {
  renderZakaResultOverlay,
  renderZakaStartScreen,
  renderZakaStatusBanner,
} from '../zakaView';

const ticket: ZakaTicket = {
  v: 1,
  typ: 'start',
  id: '0123456789abcdef',
  iat: 1790000000000,
  exp: 4102444800000,
  name: 'Aya',
  stake: 1000,
  fee: 200,
  pts: 25000,
  tier: 'BLITZ',
  ret: 'https://example.org/zaka/index.html',
  lang: 'ja',
};

describe('Zaka ticket and result UI', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('renders the Japanese ticket terms and starts with selectable game rules', () => {
    const onPlayerCountChange = vi.fn();
    const onGameLengthChange = vi.fn();
    const onStart = vi.fn();
    const screen = renderZakaStartScreen({
      ticket,
      lang: 'ja',
      playerCount: 4,
      gameLength: 'tonpuu',
      busy: false,
      onPlayerCountChange,
      onGameLengthChange,
      onStart,
    });

    expect(screen.textContent).toContain('持ち込み額');
    expect(screen.textContent).toContain('場代');
    expect(screen.textContent).toContain('25,000');
    expect(screen.textContent).toContain('お金や物には換えられません');
    expect(screen.textContent).not.toContain('賭け金');
    expect(screen.querySelectorAll('.zaka-choice')).toHaveLength(4);

    Array.from(screen.querySelectorAll<HTMLButtonElement>('.zaka-choice'))
      .find((button) => button.dataset.value === '3')
      ?.click();
    Array.from(screen.querySelectorAll<HTMLButtonElement>('.zaka-choice'))
      .find((button) => button.dataset.value === 'hanchan')
      ?.click();
    screen.querySelector<HTMLButtonElement>('.zaka-start-button')?.click();

    expect(onPlayerCountChange).toHaveBeenCalledWith(3);
    expect(onGameLengthChange).toHaveBeenCalledWith('hanchan');
    expect(onStart).toHaveBeenCalledOnce();
  });

  it('renders English text for an English ticket', () => {
    const screen = renderZakaStartScreen({
      ticket: { ...ticket, lang: 'en' },
      lang: 'en',
      playerCount: 4,
      gameLength: 'tonpuu',
      busy: false,
      onPlayerCountChange: () => {},
      onGameLengthChange: () => {},
      onStart: () => {},
    });
    expect(screen.textContent).toContain('Table fee');
    expect(screen.textContent).toContain('Starting points');
    expect(screen.textContent).toContain('cannot be exchanged for money or goods');
  });

  it('shows the status strip and only adds a return button when a safe URL exists', () => {
    const status = renderZakaStatusBanner(ticket, 'ja');
    expect(status.textContent).toContain('BLITZ');
    expect(status.textContent).toContain('持ち込み 1,000');
    expect(status.textContent).toContain('場代 200');

    const onBackToZaka = vi.fn();
    const result = {
      id: ticket.id,
      token: 'abc.def',
      url: ticket.ret + '#zkr=abc.def',
      final: 31200,
      st: 'end' as const,
      hands: 8,
    };
    const overlay = renderZakaResultOverlay({
      lang: 'ja',
      state: { kind: 'result', result, markedSent: false },
      onMarkSent: () => {},
      onBackToZaka,
    });
    expect(overlay.textContent).toContain('最終持ち点: 31,200');
    expect(overlay.querySelector('.zaka-result-code')).not.toBeNull();
    overlay.querySelector<HTMLButtonElement>('.zaka-back-button')?.click();
    expect(onBackToZaka).toHaveBeenCalledWith(result.url);

    const noReturn = renderZakaResultOverlay({
      lang: 'en',
      state: {
        kind: 'result',
        result: { ...result, url: null, st: 'quit' },
        markedSent: false,
      },
      onMarkSent: () => {},
      onBackToZaka,
    });
    expect(noReturn.querySelector('.zaka-back-button')).toBeNull();
    expect(noReturn.textContent).toContain('Result after leaving early');
  });

  it('offers copy fallback and explicit sent-state action', async () => {
    const result = {
      id: ticket.id,
      token: 'a-result-code-that-can-be-selected',
      url: null,
      final: 25000,
      st: 'quit' as const,
      hands: 1,
    };
    const onMarkSent = vi.fn();
    const overlay = renderZakaResultOverlay({
      lang: 'en',
      state: { kind: 'result', result, markedSent: false },
      onMarkSent,
      onBackToZaka: () => {},
    });
    const code = overlay.querySelector<HTMLTextAreaElement>('.zaka-result-code')!;
    const copyButton = overlay.querySelector<HTMLButtonElement>('.zaka-copy-button')!;
    copyButton.click();
    await Promise.resolve();
    expect(code.value).toBe(result.token);
    expect(code.selectionStart).toBe(0);
    expect(overlay.textContent).toContain('The code is selected');

    overlay.querySelector<HTMLButtonElement>('.zaka-sent-button')?.click();
    expect(onMarkSent).toHaveBeenCalledOnce();
  });
});
