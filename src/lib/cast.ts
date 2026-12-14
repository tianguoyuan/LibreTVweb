/**
 * 投屏能力检测、浏览器原生投屏调用及外部播放器唤起链接构建。
 *
 * 浏览器沙盒无法直接通过 UDP/SSDP 发现局域网 DLNA 设备，因此提供三层能力：
 * 1. 浏览器原生投屏：Safari AirPlay（webkitShowPlaybackTargetPicker）与
 *    W3C Remote Playback API（video.remote.prompt，Chrome/Edge Chromecast）。
 * 2. 外部播放器 URL Scheme：唤起本地支持 DLNA/AirPlay/Chromecast 的播放器。
 * 3. 直链复制：粘贴到电视端或手机投屏 App（如乐播投屏、Web Video Caster 等）。
 */

export type NativeCastMode = 'airplay' | 'remote' | 'none';

export interface NativeCastResult {
  ok: boolean;
  mode: NativeCastMode;
  message: string;
}

export interface ExternalCastPlayer {
  id: string;
  name: string;
  platform: string;
  href: string;
}

interface AirPlayVideoElement extends HTMLVideoElement {
  webkitShowPlaybackTargetPicker?: () => void;
}

/** 检测当前 video 元素是否支持 Safari AirPlay 隔空播放 */
export function supportsAirPlay(video: HTMLVideoElement | null | undefined): boolean {
  if (!video) return false;
  return typeof (video as AirPlayVideoElement).webkitShowPlaybackTargetPicker === 'function';
}

/** 检测当前 video 元素是否支持 W3C Remote Playback API（Chrome/Edge 投放等） */
export function supportsRemotePlayback(video: HTMLVideoElement | null | undefined): boolean {
  if (!video) return false;
  if (video.disableRemotePlayback) return false;
  return typeof video.remote?.prompt === 'function';
}

/** 获取当前可用的浏览器原生投屏方式 */
export function detectNativeCastMode(video: HTMLVideoElement | null | undefined): NativeCastMode {
  if (supportsAirPlay(video)) return 'airplay';
  if (supportsRemotePlayback(video)) return 'remote';
  return 'none';
}

/**
 * 触发浏览器原生投屏选择器。
 * 注意：MSE（blob: URL）流在部分浏览器中可能无法直接通过 remote.prompt 投送，
 * 此时会捕获错误并返回友好提示，引导用户使用外部播放器或复制直链。
 */
export async function triggerNativeCast(
  video: HTMLVideoElement | null | undefined
): Promise<NativeCastResult> {
  if (!video) {
    return {
      ok: false,
      mode: 'none',
      message: '播放器尚未就绪，请等待视频加载后再试',
    };
  }

  if (supportsAirPlay(video)) {
    try {
      (video as AirPlayVideoElement).webkitShowPlaybackTargetPicker!();
      return {
        ok: true,
        mode: 'airplay',
        message: '已打开 AirPlay 隔空播放设备列表',
      };
    } catch {
      return {
        ok: false,
        mode: 'airplay',
        message: '无法拉起 AirPlay，请确认设备与电视在同一 Wi-Fi 下',
      };
    }
  }

  if (supportsRemotePlayback(video)) {
    try {
      await video.remote.prompt();
      return {
        ok: true,
        mode: 'remote',
        message: '已打开浏览器投屏设备列表',
      };
    } catch (err) {
      const name = err instanceof Error ? err.name : '';
      if (name === 'NotAllowedError' || name === 'AbortError') {
        return {
          ok: false,
          mode: 'remote',
          message: '已取消投屏选择',
        };
      }
      if (name === 'NotFoundError') {
        return {
          ok: false,
          mode: 'remote',
          message: '未发现可用的 Cast 投屏设备，请确认与电视在同一局域网，或使用下方外部播放器 / 复制地址投屏',
        };
      }
      if (name === 'NotSupportedError' || name === 'InvalidStateError') {
        return {
          ok: false,
          mode: 'remote',
          message: '当前视频流暂不支持浏览器直投，建议使用下方外部播放器或复制播放地址投屏',
        };
      }
      return {
        ok: false,
        mode: 'remote',
        message: '浏览器投屏不可用，请尝试下方外部播放器或复制播放地址',
      };
    }
  }

  return {
    ok: false,
    mode: 'none',
    message: '当前浏览器不支持原生投屏，请使用下方外部播放器打开或复制地址到投屏 App',
  };
}

/**
 * 构建外部支持投屏的播放器唤起链接（URL Scheme）。
 * 仅对 http/https 播放地址生效，避免注入非预期协议。
 */
export function buildExternalCastPlayers(url: string, title?: string): ExternalCastPlayer[] {
  const trimmed = url.trim();
  if (!/^https?:\/\//i.test(trimmed)) return [];

  const encodedUrl = encodeURIComponent(trimmed);
  const encodedTitle = encodeURIComponent((title || 'LibreTV').trim() || 'LibreTV');

  return [
    {
      id: 'vlc',
      name: 'VLC',
      platform: '全平台 / Chromecast',
      href: `vlc://${trimmed}`,
    },
    {
      id: 'potplayer',
      name: 'PotPlayer',
      platform: 'Windows',
      href: `potplayer://${trimmed}`,
    },
    {
      id: 'iina',
      name: 'IINA',
      platform: 'macOS',
      href: `iina://weblink?url=${encodedUrl}`,
    },
    {
      id: 'infuse',
      name: 'Infuse',
      platform: 'iOS / macOS',
      href: `infuse://x-callback-url/play?url=${encodedUrl}`,
    },
    {
      id: 'nplayer',
      name: 'nPlayer',
      platform: 'iOS / Android (DLNA)',
      href: `nplayer-${trimmed}`,
    },
    {
      id: 'mxplayer',
      name: 'MX Player',
      platform: 'Android',
      href: `intent:${trimmed}#Intent;package=com.mxtech.videoplayer.ad;S.title=${encodedTitle};end`,
    },
  ];
}
