import type { AbortiveDrawReason, Meld } from '../types/state';
import type { Wind } from '../types/rule';
import type { TileKind } from '../types/tile';
import { formatRoomDisplayName } from '../net/rooms';

export type TableLanguage = 'ja' | 'en';

const WIND_LABELS: Record<Wind, { ja: string; en: string; shortEn: string }> = {
  E: { ja: '東', en: 'East', shortEn: 'E' },
  S: { ja: '南', en: 'South', shortEn: 'S' },
  W: { ja: '西', en: 'West', shortEn: 'W' },
  N: { ja: '北', en: 'North', shortEn: 'N' },
};

const HONOR_TILE_LABELS: Record<string, { ja: string; en: string }> = {
  '1z': { ja: '東', en: 'East Wind' },
  '2z': { ja: '南', en: 'South Wind' },
  '3z': { ja: '西', en: 'West Wind' },
  '4z': { ja: '北', en: 'North Wind' },
  '5z': { ja: '白', en: 'White Dragon' },
  '6z': { ja: '發', en: 'Green Dragon' },
  '7z': { ja: '中', en: 'Red Dragon' },
};

const SUIT_LABELS: Record<'m' | 'p' | 's', { ja: string; en: string }> = {
  m: { ja: '萬', en: 'Man' },
  p: { ja: '筒', en: 'Pin' },
  s: { ja: '索', en: 'Sou' },
};

const ABORTIVE_DRAW_EN: Record<
  AbortiveDrawReason,
  { title: string; description: string }
> = {
  kyuushu_kyuuhai: {
    title: 'Nine Terminals and Honors',
    description:
      'The first drawn hand contained at least nine distinct terminal and honor tiles, so the hand ended in an abortive draw.',
  },
  suufon_renda: {
    title: 'Four Winds',
    description:
      'All four players discarded the same wind on their first turn, so the hand ended in an abortive draw.',
  },
  suucha_riichi: {
    title: 'Four Riichi',
    description:
      'All four players declared riichi, so the hand ended in an abortive draw.',
  },
  suukanzu: {
    title: 'Four Kans',
    description:
      'Four kans were declared by at least two players, so the hand ended in an abortive draw.',
  },
  sancha_hou: {
    title: 'Triple Ron',
    description:
      'Three players declared ron on the same discard, so the hand ended in an abortive draw.',
  },
};

const MELD_LABELS_EN: Record<Meld['type'], string> = {
  pon: 'Pon',
  chi: 'Chi',
  daiminkan: 'Open kan',
  kakan: 'Added kan',
  ankan: 'Concealed kan',
};

const YAKU_LABELS_EN: Record<string, string> = {
  yakuhai_haku: 'White Dragon',
  yakuhai_hatsu: 'Green Dragon',
  yakuhai_chun: 'Red Dragon',
  honitsu: 'Half flush',
  chinitsu: 'Full flush',
  rinshan_kaihou: 'After a kan (rinshan kaihou)',
  chankan: 'Robbing a kan (chankan)',
  haitei_tsumo: 'Last tile draw (haitei)',
  houtei_ron: 'Last discard (houtei)',
  double_riichi: 'Double riichi',
  riichi: 'Riichi',
  ippatsu: 'Ippatsu',
  chiitoitsu: 'Seven pairs',
  menzen_tsumo: 'Closed self-draw (menzen tsumo)',
  tanyao: 'All simples (tanyao)',
  honroutou: 'All terminals and honors',
  pinfu: 'Pinfu',
  ryanpeikou: 'Twice pure double chow',
  iipeikou: 'Pure double chow',
  sanshoku_doujun: 'Mixed triple sequence',
  ittsu: 'Pure straight (ittsu)',
  toitoi: 'All triplets (toitoi)',
  sanankou: 'Three concealed triplets',
  sanshoku_doukou: 'Mixed triple triplets',
  sankantsu: 'Three kans',
  chanta: 'Half outside hand (chanta)',
  junchan: 'Pure outside hand (junchan)',
  shousangen: 'Little three dragons',
  tenhou: 'Blessing of Heaven (tenhou)',
  chiihou: 'Blessing of Earth (chiihou)',
  kokushi: 'Thirteen orphans (kokushi musou)',
  kokushi_13: 'Thirteen orphans, 13-sided wait',
  tsuuiisou: 'All honors (tsuuiisou)',
  suuankou: 'Four concealed triplets (suuankou)',
  suuankou_tanki: 'Four concealed triplets, single wait',
  daisangen: 'Big three dragons (daisangen)',
  shousuushii: 'Little four winds (shousuushii)',
  daisuushii: 'Big four winds (daisuushii)',
  ryuuiisou: 'All green (ryuuiisou)',
  chinroutou: 'All terminals (chinroutou)',
  chuuren_poutou: 'Nine gates (chuuren poutou)',
  junsei_chuuren: 'Pure nine gates (junsei chuuren poutou)',
  suukantsu: 'Four kans (suukantsu)',
};

const SCORE_LABELS_EN: Record<string, string> = {
  満貫: 'Mangan',
  跳満: 'Haneman',
  倍満: 'Baiman',
  三倍満: 'Sanbaiman',
  役満: 'Yakuman',
  ダブル役満: 'Double yakuman',
  トリプル役満: 'Triple yakuman',
  数え役満: 'Counted yakuman',
};

export function formatWindForTable(wind: Wind, language: TableLanguage): string {
  return WIND_LABELS[wind][language];
}

export function formatWindShortForTable(
  wind: Wind,
  language: TableLanguage,
): string {
  return language === 'en' ? WIND_LABELS[wind].shortEn : WIND_LABELS[wind].ja;
}

export function formatRoundForTable(
  wind: Wind,
  kyokuNumber: number,
  language: TableLanguage,
  honba?: number,
): string {
  if (language === 'ja') {
    const suffix = honba === undefined ? '' : ` ${honba}本場`;
    return `${WIND_LABELS[wind].ja}${kyokuNumber}局${suffix}`;
  }
  const honbaText = honba === undefined ? '' : ` · Honba ${honba}`;
  return `${WIND_LABELS[wind].en} ${kyokuNumber}${honbaText}`;
}

export function formatTileForTable(
  kind: TileKind,
  language: TableLanguage,
): string {
  if (kind.endsWith('z')) {
    return HONOR_TILE_LABELS[kind]?.[language] ?? kind;
  }
  const number = Number(kind[0]);
  const suit = SUIT_LABELS[kind[1] as 'm' | 'p' | 's'];
  if (!suit) return kind;
  return language === 'en' ? `${number} ${suit.en}` : `${number}${suit.ja}`;
}

export function formatCallTileForTable(
  tile: { kind: TileKind; isRed: boolean },
  language: TableLanguage,
): string {
  const label = formatTileForTable(tile.kind, language);
  if (!tile.isRed) return label;
  return language === 'en' ? `Red ${label}` : `赤${label}`;
}

export function formatMeldForTable(
  type: Meld['type'],
  language: TableLanguage,
): string {
  if (language === 'en') return MELD_LABELS_EN[type];
  switch (type) {
    case 'pon':
      return 'ポン';
    case 'chi':
      return 'チー';
    case 'daiminkan':
      return '大明槓';
    case 'kakan':
      return '加槓';
    case 'ankan':
      return '暗槓';
  }
}

export function formatAbortiveDrawForTable(
  reason: AbortiveDrawReason,
  language: TableLanguage,
): { title: string; description: string } {
  if (language === 'en') return ABORTIVE_DRAW_EN[reason];
  switch (reason) {
    case 'kyuushu_kyuuhai':
      return {
        title: '九種九牌',
        description: '第1ツモ時に么九牌が9種以上あったため途中流局となりました。',
      };
    case 'suufon_renda':
      return {
        title: '四風連打',
        description: '1巡目に4人全員が同じ風牌を捨てたため途中流局となりました。',
      };
    case 'suucha_riichi':
      return {
        title: '四家立直',
        description: '4人全員がリーチを宣言したため途中流局となりました。',
      };
    case 'suukanzu':
      return {
        title: '四槓散了',
        description: '2人以上で合計4回の槓が行われたため途中流局となりました。',
      };
    case 'sancha_hou':
      return {
        title: '三家和',
        description: '3人同時にロン宣言が発生したため途中流局となりました。',
      };
  }
}

export function formatScoreLabelForTable(
  label: string,
  language: TableLanguage,
): string {
  if (language === 'ja') return label;
  const scoreLimit = SCORE_LABELS_EN[label];
  if (scoreLimit) return scoreLimit;
  const fuHan = /^(\d+)符(\d+)翻$/.exec(label);
  if (fuHan) return `${fuHan[2]} han ${fuHan[1]} fu`;
  return label;
}

export function formatYakuForTable(
  id: string,
  name: string,
  language: TableLanguage,
): string {
  if (language === 'ja') return name;
  if (id === 'yakuhai_round_wind' || id === 'yakuhai_seat_wind') {
    const windKanji = name.slice(-1);
    const wind = (Object.keys(WIND_LABELS) as Wind[]).find(
      (key) => WIND_LABELS[key].ja === windKanji,
    );
    const prefix = id === 'yakuhai_round_wind' ? 'Round wind' : 'Seat wind';
    return `${prefix}${wind ? ` (${WIND_LABELS[wind].en})` : ''}`;
  }
  return YAKU_LABELS_EN[id] ?? name;
}

export function formatMahjongPoints(value: number, language: TableLanguage): string {
  const points = Math.round(value).toLocaleString();
  return language === 'en' ? `${points} pts` : `${points}点`;
}

export function formatRankForTable(rank: number, language: TableLanguage): string {
  return language === 'en' ? `#${rank}` : `${rank}位`;
}

export function formatRoomForTable(roomCode: string, language: TableLanguage): string {
  if (language === 'ja') return formatRoomDisplayName(roomCode);
  if (roomCode === 'LOCAL') return 'Local CPU game';
  return roomCode ? `Room ${roomCode}` : '';
}
