export type ZakaLanguage = 'ja' | 'en';
export type ZakaSeatCode = 'me' | 'h' | 'n' | 'a' | 'p';
export type ZakaResultStatus = 'end' | 'quit';

export interface ZakaTicket {
  v: 1;
  typ: 'start';
  id: string;
  iat: number;
  exp: number;
  name: string;
  stake: number;
  fee: number;
  pts: number;
  tier: string;
  ret: string;
  lang: string;
}

export interface ZakaResult {
  v: 1;
  typ: 'result';
  id: string;
  iat: number;
  ts: number;
  start: number;
  final: number;
  st: ZakaResultStatus;
  seats: ZakaSeatCode[];
  hands: number;
}

export interface ZakaFinishInput {
  final: number;
  st: ZakaResultStatus;
  seats: ZakaSeatCode[];
  hands: number;
}

export interface ZakaFinishOutput {
  token: string;
  url: string | null;
  result: ZakaResult;
}

export interface ZakaStoredResult {
  token: string;
  id: string;
  url: string | null;
}

export type ZakaTicketReadResult =
  | { ok: true; ticket: ZakaTicket }
  | { ok: false; why: string }
  | null;

export interface ZakaBridgeApi {
  readTicket(text: string): ZakaTicketReadResult;
  finish(ticket: ZakaTicket, result: ZakaFinishInput): ZakaFinishOutput;
  unsent(): ZakaStoredResult | null;
  sent(): void;
  _: {
    sha256(message: Uint8Array): Uint8Array;
    hmac(key: Uint8Array, message: Uint8Array): Uint8Array;
    sign(kind: 'ticket' | 'result', value: unknown): string;
    open(
      kind: 'ticket' | 'result',
      token: string,
    ): { ok: true; obj: unknown } | { ok: false; why: string };
    u8(value: string): Uint8Array;
    b64(value: Uint8Array): string;
  };
}

declare global {
  interface Window {
    ZakaBridge?: ZakaBridgeApi;
  }
}

export {};
