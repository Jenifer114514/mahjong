import type { GameLength, PlayerCount } from '../types/rule';
import type {
  ZakaLanguage,
  ZakaTicket,
} from '../types/zakaBridge';
import type { RestoredZakaResult } from '../zaka/zaka';

const TEXT = {
  ja: {
    startTitle: 'ザカ連携対局',
    playerName: 'プレイヤー',
    stake: '持ち込み額',
    fee: '場代',
    points: '開始持ち点',
    playerCount: '卓の人数',
    fourPlayers: '4人麻雀',
    threePlayers: '3人麻雀',
    gameLength: '対局の長さ',
    tonpuu: '東風戦',
    hanchan: '半荘戦',
    startGame: '対局を始める',
    retry: 'もう一度開始する',
    normalCpu: 'CPUとのローカル対局です。CPUの席はすべて「ふつう」です。',
    notice: 'ザカは遊びのポイントで、お金や物には換えられません。',
    invalid: 'ザカのチケットが使えません（期限切れ、または壊れています）。ふつうの麻雀として遊べます。',
    starting: '対局を準備しています…',
    leaveTitle: '席を立ちますか？',
    leaveDescription: 'いまの持ち点で結果を作成します。この操作は取り消せません。',
    leaveResultError: 'ザカの結果を作成できませんでした。画面を閉じずにもう一度お試しください。',
    continueGame: '対局を続ける',
    leaveSeat: '席を立つ（いまの持ち点で精算）',
    resultTitle: 'ザカへの結果',
    completedTitle: 'このチケットの対局は完了しています',
    completedDescription: '同じチケットでは新しい対局を始められません。ザカ側で新しいチケットを作成してください。',
    finalPoints: '最終持ち点',
    resultCode: '結果コード（コピーしてザカ側へ）',
    copy: 'コピー',
    copied: 'コピーしました。',
    selectToCopy: 'コードを選択しました。コピーしてください。',
    copyFailed: 'コードを選択しました。コピーしてください。',
    backToZaka: 'ザカに結果を返す',
    handoffHelp: 'コードを渡すには、チケットを作ったのと同じブラウザでザカのアプリを開き、「結果コードを入力」に貼り付けてください。',
    markSent: '結果コードを渡し終えた',
    sent: '結果コードを渡したことを記録しました。端末に保存されていた未送信コードを削除しました。このチケットでは結果を再発行しません。',
    sentTitle: '結果コードの受け渡しを記録しました',
    waitingTitle: '終局しました。結果を準備しています。',
    waitingDescription: 'ザカ側が終局から60秒未満の結果を受け付けないため、少しお待ちください。',
    waitSeconds: (seconds: number) => `結果コードを作成できるまで約 ${seconds} 秒です。`,
    quitResult: '途中で席を立った結果',
    endResult: '終局結果',
    pendingOther: '先に未送信の結果コードを渡してください。',
    codeUnavailable: '結果コードを読み取れませんでした。画面に表示されるコードをそのまま渡してください。',
  },
  en: {
    startTitle: 'Zaka Mahjong',
    playerName: 'Player',
    stake: 'Stake',
    fee: 'Table fee',
    points: 'Starting points',
    playerCount: 'Players',
    fourPlayers: '4 players',
    threePlayers: '3 players',
    gameLength: 'Game length',
    tonpuu: 'East-only',
    hanchan: 'Half-game',
    startGame: 'Start game',
    retry: 'Try starting again',
    normalCpu: 'Play locally against CPUs. Every CPU seat uses the normal level.',
    notice: 'Zaka points are for play only and cannot be exchanged for money or goods.',
    invalid: 'This Zaka ticket is unavailable (expired or damaged). You can still play a normal mahjong game.',
    starting: 'Preparing your game…',
    leaveTitle: 'Leave your seat?',
    leaveDescription: 'A result will be created using your current points. This cannot be undone.',
    leaveResultError: 'Could not create the Zaka result. Keep this page open and try again.',
    continueGame: 'Continue game',
    leaveSeat: 'Leave seat (settle current points)',
    resultTitle: 'Result for Zaka',
    completedTitle: 'This ticket has already been completed',
    completedDescription: 'A new game cannot be started with the same ticket. Create a new ticket in Zaka.',
    finalPoints: 'Final points',
    resultCode: 'Result code (copy it to Zaka)',
    copy: 'Copy',
    copied: 'Copied.',
    selectToCopy: 'The code is selected. Copy it now.',
    copyFailed: 'The code is selected. Copy it now.',
    backToZaka: 'Return result to Zaka',
    handoffHelp: 'To hand off the code, open Zaka in the same browser that created the ticket and paste it into “Enter result code”.',
    markSent: 'I have handed off the result code',
    sent: 'Handoff recorded. The locally saved unsent result code has been cleared. This ticket will not create another result.',
    sentTitle: 'Result code handoff recorded',
    waitingTitle: 'Game complete. Preparing the result.',
    waitingDescription: 'Zaka does not accept an “end” result before 60 seconds have passed. Please wait briefly.',
    waitSeconds: (seconds: number) => `The result code will be ready in about ${seconds} seconds.`,
    quitResult: 'Result after leaving early',
    endResult: 'Game result',
    pendingOther: 'Hand off the previous unsent result code first.',
    codeUnavailable: 'The result could not be decoded. Hand off the displayed code exactly as shown.',
  },
} satisfies Record<ZakaLanguage, Record<string, string | ((seconds: number) => string)>>;

function formatPoints(value: number): string {
  return Math.round(value).toLocaleString();
}

function createTextElement<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  text: string,
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = text;
  return element;
}

function makeChoiceButton(
  label: string,
  selected: boolean,
  onClick: () => void,
  value: string,
): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = `zaka-choice${selected ? ' is-active' : ''}`;
  button.setAttribute('aria-pressed', String(selected));
  button.dataset.value = value;
  button.textContent = label;
  button.addEventListener('click', onClick);
  return button;
}

export interface ZakaStartScreenOptions {
  ticket: ZakaTicket;
  lang: ZakaLanguage;
  playerCount: PlayerCount;
  gameLength: GameLength;
  busy: boolean;
  error?: string | null;
  onPlayerCountChange: (playerCount: PlayerCount) => void;
  onGameLengthChange: (gameLength: GameLength) => void;
  onStart: () => void;
}

export function renderZakaStartScreen(options: ZakaStartScreenOptions): HTMLElement {
  const text = TEXT[options.lang];
  const screen = document.createElement('main');
  screen.className = 'zaka-start-screen';
  screen.setAttribute('data-zaka-screen', 'start');

  const card = document.createElement('section');
  card.className = 'zaka-card';
  card.setAttribute('aria-labelledby', 'zaka-start-title');
  const title = createTextElement('h1', 'zaka-title', text.startTitle);
  title.id = 'zaka-start-title';
  const name = createTextElement(
    'p',
    'zaka-player-name',
    options.ticket.name ? `${text.playerName}: ${options.ticket.name}` : text.playerName,
  );
  const details = document.createElement('dl');
  details.className = 'zaka-ticket-details';
  const rows: Array<[string, string]> = [
    [text.stake, `${options.ticket.tier} · ${formatPoints(options.ticket.stake)}`],
    [text.fee, formatPoints(options.ticket.fee)],
    [text.points, formatPoints(options.ticket.pts)],
  ];
  for (const [label, value] of rows) {
    const row = document.createElement('div');
    row.className = 'zaka-ticket-row';
    row.append(
      createTextElement('dt', 'zaka-ticket-label', label),
      createTextElement('dd', 'zaka-ticket-value', value),
    );
    details.appendChild(row);
  }

  const notice = createTextElement('p', 'zaka-notice', text.notice);
  notice.setAttribute('role', 'note');
  const cpuNote = createTextElement('p', 'zaka-cpu-note', text.normalCpu);

  const playerField = document.createElement('fieldset');
  playerField.className = 'zaka-choice-field';
  playerField.appendChild(createTextElement('legend', 'zaka-choice-label', text.playerCount));
  const playerChoices = document.createElement('div');
  playerChoices.className = 'zaka-choice-row';
  playerChoices.append(
    makeChoiceButton(text.fourPlayers, options.playerCount === 4, () => options.onPlayerCountChange(4), '4'),
    makeChoiceButton(text.threePlayers, options.playerCount === 3, () => options.onPlayerCountChange(3), '3'),
  );
  playerField.appendChild(playerChoices);

  const lengthField = document.createElement('fieldset');
  lengthField.className = 'zaka-choice-field';
  lengthField.appendChild(createTextElement('legend', 'zaka-choice-label', text.gameLength));
  const lengthChoices = document.createElement('div');
  lengthChoices.className = 'zaka-choice-row';
  lengthChoices.append(
    makeChoiceButton(text.tonpuu, options.gameLength === 'tonpuu', () => options.onGameLengthChange('tonpuu'), 'tonpuu'),
    makeChoiceButton(text.hanchan, options.gameLength === 'hanchan', () => options.onGameLengthChange('hanchan'), 'hanchan'),
  );
  lengthField.appendChild(lengthChoices);

  const error = options.error
    ? createTextElement('p', 'zaka-start-error', options.error)
    : null;
  const startButton = document.createElement('button');
  startButton.type = 'button';
  startButton.className = 'btn btn-primary zaka-start-button';
  startButton.disabled = options.busy;
  startButton.textContent = options.busy
    ? text.starting
    : options.error
      ? text.retry
      : text.startGame;
  startButton.addEventListener('click', options.onStart);

  card.append(title, name, details, notice, cpuNote, playerField, lengthField);
  if (error) card.appendChild(error);
  card.appendChild(startButton);
  screen.appendChild(card);
  return screen;
}

export function renderZakaLoadingScreen(lang: ZakaLanguage): HTMLElement {
  const text = TEXT[lang];
  const screen = document.createElement('main');
  screen.className = 'zaka-start-screen';
  screen.dataset.zakaScreen = 'loading';
  const card = document.createElement('section');
  card.className = 'zaka-card zaka-loading-card';
  card.setAttribute('role', 'status');
  card.appendChild(createTextElement('p', 'zaka-loading-text', text.starting));
  screen.appendChild(card);
  return screen;
}

export function renderZakaInvalidWarning(lang: ZakaLanguage = 'ja'): HTMLElement {
  const warning = createTextElement('aside', 'zaka-invalid-warning', TEXT[lang].invalid as string);
  warning.setAttribute('role', 'status');
  return warning;
}

export function renderZakaStatusBanner(
  ticket: ZakaTicket,
  lang: ZakaLanguage,
): HTMLElement {
  const text = TEXT[lang];
  const banner = document.createElement('aside');
  banner.className = 'zaka-status-banner';
  banner.setAttribute('role', 'note');
  const summary = lang === 'ja'
    ? `ザカ: ${ticket.tier} · 持ち込み ${formatPoints(ticket.stake)} · 場代 ${formatPoints(ticket.fee)} · 持ち点 ${formatPoints(ticket.pts)}`
    : `Zaka: ${ticket.tier} · Stake ${formatPoints(ticket.stake)} · Table fee ${formatPoints(ticket.fee)} · Starting points ${formatPoints(ticket.pts)}`;
  banner.append(
    createTextElement('strong', 'zaka-status-summary', summary),
    createTextElement('span', 'zaka-notice zaka-status-notice', text.notice as string),
  );
  return banner;
}

export type ZakaOverlayState =
  | { kind: 'result'; result: RestoredZakaResult; markedSent: boolean; pendingOtherTicket?: boolean }
  | { kind: 'waiting'; seconds: number }
  | { kind: 'already-used' }
  | { kind: 'sent' };

export interface ZakaResultOverlayOptions {
  lang: ZakaLanguage;
  state: ZakaOverlayState;
  onMarkSent: () => void;
  onBackToZaka: (url: string) => void;
}

export function renderZakaResultOverlay(
  options: ZakaResultOverlayOptions,
): HTMLElement {
  const text = TEXT[options.lang];
  const backdrop = document.createElement('div');
  backdrop.className = 'zaka-result-backdrop';
  backdrop.setAttribute('role', 'dialog');
  backdrop.setAttribute('aria-modal', 'true');
  backdrop.setAttribute('aria-labelledby', 'zaka-result-title');
  backdrop.dataset.zakaResultState = options.state.kind;

  const panel = document.createElement('section');
  panel.className = 'zaka-result-card';
  const title = createTextElement(
    'h1',
    'zaka-result-title',
    options.state.kind === 'result'
      ? text.resultTitle
      : options.state.kind === 'waiting'
        ? text.waitingTitle
        : options.state.kind === 'sent'
          ? text.sentTitle
          : text.completedTitle,
  );
  title.id = 'zaka-result-title';
  panel.appendChild(title);

  if (options.state.kind === 'already-used') {
    panel.appendChild(createTextElement('p', 'zaka-result-help', text.completedDescription));
  } else if (options.state.kind === 'sent') {
    panel.appendChild(createTextElement('p', 'zaka-sent-note', text.sent as string));
  } else if (options.state.kind === 'waiting') {
    panel.appendChild(createTextElement('p', 'zaka-result-help', text.waitingDescription));
    const waitMessage = typeof text.waitSeconds === 'function'
      ? text.waitSeconds(options.state.seconds)
      : '';
    panel.appendChild(createTextElement('p', 'zaka-wait-seconds', waitMessage));
  } else {
    const result = options.state.result;
    const titleText = result.st === 'quit' ? text.quitResult : text.endResult;
    panel.appendChild(createTextElement('p', 'zaka-result-kind', titleText));
    if (result.final !== null) {
      panel.appendChild(
        createTextElement('p', 'zaka-final-points', `${text.finalPoints}: ${formatPoints(result.final)}`),
      );
    } else {
      panel.appendChild(createTextElement('p', 'zaka-result-help', text.codeUnavailable));
    }
    if (options.state.pendingOtherTicket) {
      panel.appendChild(createTextElement('p', 'zaka-pending-note', text.pendingOther));
    }

    panel.appendChild(createTextElement('label', 'zaka-code-label', text.resultCode));
    const code = document.createElement('textarea');
    code.className = 'zaka-result-code';
    code.readOnly = true;
    code.value = result.token;
    code.setAttribute('aria-label', text.resultCode);
    code.spellcheck = false;
    panel.appendChild(code);

    const actions = document.createElement('div');
    actions.className = 'zaka-result-actions';
    const copyStatus = createTextElement('span', 'zaka-copy-status', '');
    copyStatus.setAttribute('role', 'status');
    const copyButton = document.createElement('button');
    copyButton.type = 'button';
    copyButton.className = 'btn btn-secondary zaka-copy-button';
    copyButton.textContent = text.copy as string;
    copyButton.addEventListener('click', async () => {
      try {
        if (!navigator.clipboard?.writeText) throw new Error('clipboard unavailable');
        await navigator.clipboard.writeText(code.value);
        copyStatus.textContent = text.copied as string;
      } catch {
        code.focus();
        code.select();
        code.setSelectionRange(0, code.value.length);
        copyStatus.textContent = text.copyFailed as string;
      }
    });
    actions.append(copyButton, copyStatus);

    if (result.url) {
      const backButton = document.createElement('button');
      backButton.type = 'button';
      backButton.className = 'btn btn-primary zaka-back-button';
      backButton.textContent = text.backToZaka as string;
      backButton.addEventListener('click', () => options.onBackToZaka(result.url!));
      actions.appendChild(backButton);
    }
    panel.appendChild(actions);
    panel.appendChild(createTextElement('p', 'zaka-result-help', text.handoffHelp as string));
    if (options.state.markedSent) {
      panel.appendChild(createTextElement('p', 'zaka-sent-note', text.sent as string));
    } else {
      const sentButton = document.createElement('button');
      sentButton.type = 'button';
      sentButton.className = 'btn btn-secondary zaka-sent-button';
      sentButton.textContent = text.markSent as string;
      sentButton.addEventListener('click', options.onMarkSent);
      panel.appendChild(sentButton);
    }
  }

  backdrop.appendChild(panel);
  return backdrop;
}

export function getZakaUiText(
  lang: ZakaLanguage,
  key: keyof (typeof TEXT)['ja'],
): string | ((seconds: number) => string) {
  return TEXT[lang][key];
}
