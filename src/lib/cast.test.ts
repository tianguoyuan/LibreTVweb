import { describe, expect, it, vi } from 'vitest';
import {
  detectNativeCastMode,
  supportsAirPlay,
  supportsRemotePlayback,
  triggerNativeCast,
} from './cast';

describe('cast 原生投屏工具', () => {
  describe('能力检测', () => {
    it('video 为空时返回不支持', () => {
      expect(supportsAirPlay(null)).toBe(false);
      expect(supportsRemotePlayback(null)).toBe(false);
      expect(detectNativeCastMode(null)).toBe('none');
    });

    it('支持 webkitShowPlaybackTargetPicker 时优先识别为 airplay', () => {
      const video = {
        webkitShowPlaybackTargetPicker: vi.fn(),
        remote: { prompt: vi.fn() },
      } as unknown as HTMLVideoElement;

      expect(supportsAirPlay(video)).toBe(true);
      expect(supportsRemotePlayback(video)).toBe(true);
      expect(detectNativeCastMode(video)).toBe('airplay');
    });

    it('仅支持 remote.prompt 时识别为 remote，disableRemotePlayback=true 时视为不支持', () => {
      const video = {
        remote: { prompt: vi.fn() },
        disableRemotePlayback: false,
      } as unknown as HTMLVideoElement;
      expect(detectNativeCastMode(video)).toBe('remote');

      const disabledVideo = {
        remote: { prompt: vi.fn() },
        disableRemotePlayback: true,
      } as unknown as HTMLVideoElement;
      expect(detectNativeCastMode(disabledVideo)).toBe('none');
    });
  });

  describe('triggerNativeCast', () => {
    it('AirPlay 可用时调用 webkitShowPlaybackTargetPicker', async () => {
      const picker = vi.fn();
      const video = { webkitShowPlaybackTargetPicker: picker } as unknown as HTMLVideoElement;

      const res = await triggerNativeCast(video);
      expect(picker).toHaveBeenCalledTimes(1);
      expect(res.ok).toBe(true);
      expect(res.mode).toBe('airplay');
    });

    it('Remote Playback 可用时调用 remote.prompt 并处理成功与异常', async () => {
      const okPrompt = vi.fn().mockResolvedValue(undefined);
      const videoOk = { remote: { prompt: okPrompt } } as unknown as HTMLVideoElement;
      const resOk = await triggerNativeCast(videoOk);
      expect(okPrompt).toHaveBeenCalledTimes(1);
      expect(resOk.ok).toBe(true);
      expect(resOk.mode).toBe('remote');

      const notFoundErr = new Error('no device');
      notFoundErr.name = 'NotFoundError';
      const videoNotFound = {
        remote: { prompt: vi.fn().mockRejectedValue(notFoundErr) },
      } as unknown as HTMLVideoElement;
      const resNotFound = await triggerNativeCast(videoNotFound);
      expect(resNotFound.ok).toBe(false);
      expect(resNotFound.message).toContain('未发现可用的投屏设备');

      const notSupportedErr = new Error('unsupported');
      notSupportedErr.name = 'NotSupportedError';
      const videoUnsupported = {
        remote: { prompt: vi.fn().mockRejectedValue(notSupportedErr) },
      } as unknown as HTMLVideoElement;
      const resUnsupported = await triggerNativeCast(videoUnsupported);
      expect(resUnsupported.ok).toBe(false);
      expect(resUnsupported.message).toContain('暂不支持浏览器直投');
    });

    it('无任何原生能力时返回提示', async () => {
      const res = await triggerNativeCast({} as HTMLVideoElement);
      expect(res.ok).toBe(false);
      expect(res.mode).toBe('none');
    });
  });
});
