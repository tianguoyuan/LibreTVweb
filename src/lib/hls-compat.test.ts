import { describe, expect, it } from 'vitest';
import { canPlayNativeHls, isUcOrQuarkBrowser, shouldUseNativeHls } from './hls-compat';

describe('hls-compat 原生 HLS 兼容判定', () => {
  it('canPlayNativeHls 正确识别 apple.mpegurl / x-mpegURL', () => {
    expect(canPlayNativeHls(null)).toBe(false);
    expect(canPlayNativeHls({ canPlayType: () => '' })).toBe(false);
    expect(
      canPlayNativeHls({
        canPlayType: (t) => (t === 'application/vnd.apple.mpegurl' ? 'maybe' : ''),
      })
    ).toBe(true);
    expect(
      canPlayNativeHls({
        canPlayType: (t) => (t === 'application/x-mpegURL' ? 'probably' : ''),
      })
    ).toBe(true);
  });

  it('isUcOrQuarkBrowser 识别 UC 与夸克浏览器 UA', () => {
    expect(isUcOrQuarkBrowser('Mozilla/5.0 ... UCBrowser/15.5.0 Mobile')).toBe(true);
    expect(isUcOrQuarkBrowser('Mozilla/5.0 ... Quark/6.8.0 Mobile')).toBe(true);
    expect(isUcOrQuarkBrowser('Mozilla/5.0 Chrome/128.0.0.0 Safari/537.36')).toBe(false);
  });

  it('shouldUseNativeHls 在不支持 MSE 或 UC/夸克原生支持时返回 true', () => {
    // iOS Safari / iOS UC（不支持 MSE，但原生支持 HLS）
    expect(shouldUseNativeHls({ hlsSupported: false, canPlayNative: true, ua: 'Safari' })).toBe(true);
    // 安卓 UC（即使支持 MSE，原生支持 HLS 时优先原生）
    expect(
      shouldUseNativeHls({ hlsSupported: true, canPlayNative: true, ua: 'Android UCBrowser/15.0' })
    ).toBe(true);
    // 桌面 Chrome（支持 MSE，不走原生）
    expect(
      shouldUseNativeHls({ hlsSupported: true, canPlayNative: false, ua: 'Chrome/128.0' })
    ).toBe(false);
    // 桌面 Safari（支持 MSE 且非 UC/夸克，保留 hls.js 以支持广告过滤与缓存）
    expect(
      shouldUseNativeHls({ hlsSupported: true, canPlayNative: true, ua: 'Macintosh Safari/605.1.15' })
    ).toBe(false);
    // 原生不支持 HLS 时一律返回 false
    expect(
      shouldUseNativeHls({ hlsSupported: false, canPlayNative: false, ua: 'UCBrowser/15.0' })
    ).toBe(false);
  });
});
