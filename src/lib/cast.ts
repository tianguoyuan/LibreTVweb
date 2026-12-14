/**
 * 浏览器原生投屏能力检测与调用：
 * - Safari（iOS / macOS）：AirPlay 隔空播放（webkitShowPlaybackTargetPicker）
 * - Chrome / Edge：W3C Remote Playback API（video.remote.prompt）
 */

export type NativeCastMode = 'airplay' | 'remote' | 'none';

export interface NativeCastResult {
  ok: boolean;
  mode: NativeCastMode;
  message: string;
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

/** 触发浏览器原生投屏选择器 */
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
          message: '未发现可用的投屏设备，请确认与电视在同一局域网',
        };
      }
      if (name === 'NotSupportedError' || name === 'InvalidStateError') {
        return {
          ok: false,
          mode: 'remote',
          message: '当前视频流暂不支持浏览器直投',
        };
      }
      return {
        ok: false,
        mode: 'remote',
        message: '当前浏览器暂不可用原生投屏',
      };
    }
  }

  return {
    ok: false,
    mode: 'none',
    message: '当前浏览器不支持原生投屏',
  };
}
