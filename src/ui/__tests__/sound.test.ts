// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  loadSoundEnabledPreference,
  saveSoundEnabledPreference,
  soundEngine,
} from '../sound';

describe('soundEngine', () => {
  beforeEach(() => {
    localStorage.clear();
    soundEngine.setEnabled(true);
  });

  afterEach(() => {
    soundEngine.disposeContext();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('効果音設定の保存と読み込みができる', () => {
    expect(loadSoundEnabledPreference()).toBe(true);
    saveSoundEnabledPreference(false);
    expect(loadSoundEnabledPreference()).toBe(false);
    saveSoundEnabledPreference(true);
    expect(loadSoundEnabledPreference()).toBe(true);
  });

  it('AudioContext 未対応環境でも全サウンドメソッドが例外を投げない', () => {
    vi.stubGlobal('AudioContext', undefined);
    vi.stubGlobal('webkitAudioContext', undefined);
    expect(() => {
      soundEngine.unlock();
      soundEngine.playSelect();
      soundEngine.playDraw(0);
      soundEngine.playDiscard(0);
      soundEngine.playRiichi(0);
      soundEngine.playMeld();
      soundEngine.playDoraFlip();
      soundEngine.playAgari(true);
      soundEngine.playAgari(false);
      soundEngine.playRon();
      soundEngine.playRon({ ronCount: 2, isYakuman: true, isHighHand: true });
      soundEngine.playDrawRound();
      soundEngine.playRoundStart();
    }).not.toThrow();
  });

  it('OFF にすると AudioContext を呼ばず、タイマー予定もキャンセルされる', () => {
    const startSpy = vi.fn();
    const createOsc = vi.fn(() => ({
      type: 'sine',
      frequency: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
      connect: vi.fn(),
      start: startSpy,
      stop: vi.fn(),
    }));
    const createGain = vi.fn(() => ({
      gain: { setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
      connect: vi.fn(),
    }));
    const FakeAudioContext = vi.fn(function (this: unknown) {
      return {
        currentTime: 0,
        sampleRate: 44100,
        state: 'running',
        destination: {},
        resume: vi.fn(async () => {}),
        createOscillator: createOsc,
        createGain,
        createBuffer: vi.fn(() => ({ getChannelData: () => new Float32Array(1024) })),
        createBufferSource: vi.fn(() => ({
          buffer: null,
          connect: vi.fn(),
          start: vi.fn(),
          stop: vi.fn(),
        })),
        createBiquadFilter: vi.fn(() => ({
          type: 'bandpass',
          frequency: { setValueAtTime: vi.fn() },
          Q: { setValueAtTime: vi.fn() },
          connect: vi.fn(),
        })),
      };
    });
    vi.stubGlobal('AudioContext', FakeAudioContext);

    soundEngine.setEnabled(false);
    soundEngine.playSelect();
    soundEngine.playDiscard(0);
    soundEngine.playAgari(true);
    soundEngine.playRon({ ronCount: 2 });
    expect(startSpy).not.toHaveBeenCalled();
  });

  it('AudioContext 対応環境かつ ON 時にオシレーターで効果音を再生できる', () => {
    const startSpy = vi.fn();
    const createOsc = vi.fn(() => ({
      type: 'sine',
      frequency: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
      connect: vi.fn(),
      start: startSpy,
      stop: vi.fn(),
    }));
    const createGain = vi.fn(() => ({
      gain: { setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
      connect: vi.fn(),
    }));
    const FakeAudioContext = vi.fn(function (this: unknown) {
      return {
        currentTime: 0,
        sampleRate: 44100,
        state: 'running',
        destination: {},
        resume: vi.fn(async () => {}),
        createOscillator: createOsc,
        createGain,
        createBuffer: vi.fn(() => ({ getChannelData: () => new Float32Array(1024) })),
        createBufferSource: vi.fn(() => ({
          buffer: null,
          connect: vi.fn(),
          start: vi.fn(),
          stop: vi.fn(),
        })),
        createBiquadFilter: vi.fn(() => ({
          type: 'bandpass',
          frequency: { setValueAtTime: vi.fn() },
          Q: { setValueAtTime: vi.fn() },
          connect: vi.fn(),
        })),
      };
    });
    vi.stubGlobal('AudioContext', FakeAudioContext);

    soundEngine.setEnabled(true);
    soundEngine.playSelect();
    soundEngine.playDiscard(0);
    soundEngine.playRiichi(0);
    soundEngine.playMeld();
    soundEngine.playDoraFlip();
    soundEngine.playAgari(true);
    soundEngine.playRon({ ronCount: 2, isYakuman: true });
    soundEngine.playRoundStart();

    expect(startSpy.mock.calls.length).toBeGreaterThanOrEqual(15);
  });

  it('AudioContext が suspended の間は AudioNode を生成せず resume のみ試み、running 時は onended で disconnect し同時発音数を上限保護する', () => {
    let ctxState: AudioContextState = 'suspended';
    const resumeSpy = vi.fn(async () => {});
    const disconnectOscSpy = vi.fn();
    const disconnectGainSpy = vi.fn();
    const disconnectFilterSpy = vi.fn();
    const disconnectSrcSpy = vi.fn();
    const createdOscs: Array<{ onended: (() => void) | null }> = [];
    const createdSrcs: Array<{ onended: (() => void) | null }> = [];

    const FakeAudioContext = vi.fn(function (this: unknown) {
      return {
        currentTime: 0,
        sampleRate: 44100,
        get state() {
          return ctxState;
        },
        destination: {},
        resume: resumeSpy,
        close: vi.fn(async () => {}),
        createOscillator: vi.fn(() => {
          const osc = {
            type: 'sine',
            frequency: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
            connect: vi.fn(),
            disconnect: disconnectOscSpy,
            start: vi.fn(),
            stop: vi.fn(),
            onended: null as (() => void) | null,
          };
          createdOscs.push(osc);
          return osc;
        }),
        createGain: vi.fn(() => ({
          gain: { setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
          connect: vi.fn(),
          disconnect: disconnectGainSpy,
        })),
        createBuffer: vi.fn(() => ({ getChannelData: () => new Float32Array(1024) })),
        createBufferSource: vi.fn(() => {
          const src = {
            buffer: null,
            connect: vi.fn(),
            disconnect: disconnectSrcSpy,
            start: vi.fn(),
            stop: vi.fn(),
            onended: null as (() => void) | null,
          };
          createdSrcs.push(src);
          return src;
        }),
        createBiquadFilter: vi.fn(() => ({
          type: 'bandpass',
          frequency: { setValueAtTime: vi.fn() },
          Q: { setValueAtTime: vi.fn() },
          connect: vi.fn(),
          disconnect: disconnectFilterSpy,
        })),
      };
    });
    vi.stubGlobal('AudioContext', FakeAudioContext);

    soundEngine.setEnabled(true);
    // suspended の間に大量に鳴らそうとしても AudioNode は一切作られない
    for (let i = 0; i < 40; i++) {
      soundEngine.playSelect();
      soundEngine.playDiscard(0);
    }
    expect(resumeSpy).toHaveBeenCalled();
    expect(createdOscs.length).toBe(0);
    expect(createdSrcs.length).toBe(0);

    // running に復帰させると鳴り、かつ同時上限 (24) で暴走しない
    ctxState = 'running';
    for (let i = 0; i < 30; i++) {
      soundEngine.playSelect();
    }
    const totalVoices = createdOscs.length + createdSrcs.length;
    expect(totalVoices).toBeGreaterThan(0);
    expect(totalVoices).toBeLessThanOrEqual(24);

    // onended 発火で全ノードが disconnect される
    createdOscs[0]!.onended?.();
    createdSrcs[0]!.onended?.();
    expect(disconnectOscSpy).toHaveBeenCalledTimes(1);
    expect(disconnectSrcSpy).toHaveBeenCalledTimes(1);
    expect(disconnectFilterSpy).toHaveBeenCalledTimes(1);
    expect(disconnectGainSpy).toHaveBeenCalledTimes(2);
  });
});
