/**
 * HLS 播放引擎兼容判定（MSE hls.js vs 浏览器原生 HLS）。
 *
 * 解决两类真实兼容性问题：
 * 1. iOS 全系浏览器（Safari / iOS UC / iOS 夸克 / 微信）及部分安卓老内核不支持 MSE，
 *    `Hls.isSupported()` 为 false，直接实例化 hls.js 会静默失效并一直转圈。
 * 2. 安卓 UC / 夸克等魔改内核对 hls.js 的 MSE + Worker 存在卡死/转圈风险，
 *    且 MSE 的 `blob:` 地址会阻止浏览器自带的视频嗅探投屏；若内核原生支持 HLS，
 *    优先走原生 `<video src="...m3u8">` 既能稳定起播，又能支持浏览器一键 DLNA 投屏。
 */

export function canPlayNativeHls(video: Pick<HTMLVideoElement, 'canPlayType'> | null | undefined): boolean {
  if (!video || typeof video.canPlayType !== 'function') return false;
  return (
    video.canPlayType('application/vnd.apple.mpegurl') !== '' ||
    video.canPlayType('application/x-mpegURL') !== ''
  );
}

export function isUcOrQuarkBrowser(ua?: string): boolean {
  const agent = ua ?? (typeof navigator !== 'undefined' ? navigator.userAgent : '');
  return /UCBrowser|UCWEB|Quark/i.test(agent);
}

export function shouldUseNativeHls(params: {
  hlsSupported: boolean;
  canPlayNative: boolean;
  ua?: string;
}): boolean {
  if (!params.canPlayNative) return false;
  if (!params.hlsSupported) return true;
  if (isUcOrQuarkBrowser(params.ua)) return true;
  return false;
}
