// @vitest-environment jsdom
import { beforeAll, describe, expect, it } from 'vitest';
import { toStateView } from '../../engine/projection';
import { createInitialGameState, reduce } from '../../engine/reducer';
import { deriveRules } from '../../engine/rules';
import { buildSeededTestDeck } from '../../engine/__tests__/testHelpers';
import type { StateView } from '../../types/message';
import type { GameState } from '../../types/state';
import { renderGameTable, type TableHandlers } from '../tableView';

const handlers: TableHandlers = {
  onDiscardTile: () => {},
  onCallResponse: () => {},
  onDeclareTsumo: () => {},
  onDeclareRiichi: () => {},
  onDeclareAnkan: () => {},
  onDeclareKakan: () => {},
  onDeclareKita: () => {},
  onDeclareKyuushuKyuuhai: () => {},
  onAdvanceRound: () => {},
  onReturnToLobby: () => {},
};

function startedState(seed: number): GameState {
  const ruleConfig = { playerCount: 4 as const, gameLength: 'tonpuu' as const };
  const rules = deriveRules(ruleConfig);
  let state = createInitialGameState({
    roomCode: 'ZAKA01',
    hostPlayerId: 'p0',
    hostName: 'You',
    ruleConfig,
  });
  for (let i = 1; i < 4; i++) {
    state = reduce(state, { type: 'JOIN_PLAYER', playerId: `p${i}`, name: `CPU ${i}` });
  }
  return reduce(state, {
    type: 'START_GAME',
    shuffledDeck: buildSeededTestDeck(rules, seed),
  });
}

let state: GameState;

beforeAll(() => {
  state = startedState(4242);
});

/** 卓の表示テキストから牌の図柄（麻雀牌の字形）を除いたもの */
function visibleText(root: HTMLElement): string {
  const clone = root.cloneNode(true) as HTMLElement;
  clone.querySelectorAll('.mj-tile, .mj-tile-back').forEach((el) => el.remove());
  clone.querySelectorAll('[aria-label],[title]').forEach((el) => {
    el.removeAttribute('aria-label');
    el.removeAttribute('title');
  });
  return clone.textContent ?? '';
}

const JAPANESE = /[\u3040-\u30ff\u3400-\u9fff\uff00-\uffef]/;

function japaneseIn(root: HTMLElement): string[] {
  const hits: string[] = [];
  const text = visibleText(root);
  for (const line of text.split('\n')) {
    if (JAPANESE.test(line)) hits.push(line.trim());
  }
  return hits;
}

describe('卓上UIの英語化（Zaka 英語チケット時）', () => {
  it('対局中の卓は英語表示で日本語の文言を含まない', () => {
    const view: StateView = toStateView(state, 'p0', 0);
    const root = document.createElement('div');
    renderGameTable(root, view, { ...handlers, canLeaveGame: true, onLeaveGame: () => {} }, {
      riichiSelectingMode: false,
      autoTsumogiriEnabled: false,
      hideChat: true,
      enable3dTable: false,
      language: 'en',
    });
    expect(root.querySelector('.table-chrome-leave')?.textContent).toBe('Leave');
    expect(root.querySelector('.table-chrome-settings')?.textContent).toBe('Settings');
    expect(japaneseIn(root)).toEqual([]);
  });

  it('通常モード（language 未指定）では日本語の卓表示を維持する', () => {
    const view: StateView = toStateView(state, 'p0', 0);
    const root = document.createElement('div');
    renderGameTable(root, view, handlers, {
      riichiSelectingMode: false,
      autoTsumogiriEnabled: false,
      enable3dTable: false,
    });
    expect(root.querySelector('.table-chrome-settings')?.textContent).toBe('設定');
    expect(japaneseIn(root).length).toBeGreaterThan(0);
  });

  it('流局の結果画面（点数移行段階）は英語で表示する', () => {
    const view = toStateView(state, 'p0', 0);
    const round = view.round!;
    const drawView: StateView = {
      ...view,
      phase: 'round_end',
      round: {
        ...round,
        abortiveDrawReason: 'suucha_riichi',
        roundScoreDeltas: Object.fromEntries(
          view.players.map((p) => [p.playerId, 0]),
        ),
        nextRoundDecision: {
          outcome: 'renchan',
          reason: 'abortive_draw',
          nextHonba: round.honba + 1,
          nextRoundIndex: round.roundIndex,
        } as NonNullable<typeof round.nextRoundDecision>,
      },
    };
    const root = document.createElement('div');
    renderGameTable(root, drawView, handlers, {
      riichiSelectingMode: false,
      autoTsumogiriEnabled: false,
      enable3dTable: false,
      language: 'en',
      roundEndStep: 'scores',
    });
    const text = visibleText(root);
    expect(text).toContain('Abortive draw');
    expect(text).toContain('Four Riichi');
    expect(text).toContain('Score');
    expect(japaneseIn(root)).toEqual([]);
  });

  it('終局画面は英語で表示し日本語を含まない', () => {
    const view = toStateView(state, 'p0', 0);
    const finishedView: StateView = { ...view, phase: 'finished' };
    const root = document.createElement('div');
    renderGameTable(root, finishedView, handlers, {
      riichiSelectingMode: false,
      autoTsumogiriEnabled: false,
      enable3dTable: false,
      language: 'en',
    });
    const text = visibleText(root);
    expect(text).toContain('Final results');
    expect(text).toContain('Back to lobby');
    expect(japaneseIn(root)).toEqual([]);
  });
});
