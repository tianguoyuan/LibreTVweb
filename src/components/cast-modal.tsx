'use client';

import { useEffect, useMemo, useState } from 'react';
import { Icon } from './icon';
import { useToast } from './toast';
import { copyToClipboard } from '@/lib/clipboard';
import {
  buildExternalCastPlayers,
  detectNativeCastMode,
  triggerNativeCast,
  type NativeCastMode,
} from '@/lib/cast';
import { cn } from '@/lib/utils';

export interface CastModalProps {
  open: boolean;
  onClose: () => void;
  /** 当前视频/直播流直链 */
  url: string;
  /** 影片或频道标题（传递给外部播放器） */
  title?: string;
  /** 获取当前播放器内部 <video> 元素，用于触发浏览器原生 AirPlay / Cast */
  getVideo?: () => HTMLVideoElement | null;
}

/**
 * 投屏选项弹窗（点播 / 直播通用）：
 * 1. 浏览器原生投屏（AirPlay 隔空播放 / Chrome & Edge Remote Playback 投放）
 * 2. 一键唤起外部支持投屏（DLNA / Chromecast / AirPlay）的本地播放器
 * 3. 一键复制播放直链，粘贴到电视或手机投屏 App（如乐播投屏、Web Video Caster 等）
 */
export function CastModal({ open, onClose, url, title, getVideo }: CastModalProps) {
  const { toast } = useToast();
  const [nativeMode, setNativeMode] = useState<NativeCastMode>('none');
  const [casting, setCasting] = useState(false);
  const [nativeHint, setNativeHint] = useState('');
  const [copied, setCopied] = useState(false);

  const externalPlayers = useMemo(() => buildExternalCastPlayers(url, title), [url, title]);

  // 每次打开弹窗时重新检测原生投屏能力并重置局部提示
  useEffect(() => {
    if (!open) return;
    setNativeMode(detectNativeCastMode(getVideo?.()));
    setNativeHint('');
    setCopied(false);
  }, [open, getVideo, url]);

  // ESC 关闭 & 锁定背景滚动
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  const handleNativeCast = async () => {
    setCasting(true);
    setNativeHint('');
    try {
      const res = await triggerNativeCast(getVideo?.());
      if (res.ok) {
        toast(res.message, 'success');
      } else {
        setNativeHint(res.message);
      }
    } finally {
      setCasting(false);
    }
  };

  const handleCopyUrl = async () => {
    if (!url) return;
    const ok = await copyToClipboard(url);
    if (ok) {
      setCopied(true);
      toast('已复制播放地址，可粘贴到投屏 App 或电视播放器', 'success');
      setTimeout(() => setCopied(false), 2000);
    } else {
      toast('复制失败，请手动选中下方地址复制', 'error');
    }
  };

  const nativeLabel =
    nativeMode === 'airplay'
      ? 'AirPlay 隔空播放'
      : nativeMode === 'remote'
        ? '浏览器原生投屏 (Cast)'
        : '浏览器原生投屏';

  const nativeDesc =
    nativeMode === 'airplay'
      ? '使用 Safari 隔空播放直接投送到 Apple TV 或支持 AirPlay 的电视'
      : nativeMode === 'remote'
        ? '调用浏览器投放面板搜索局域网内的 Chromecast / 智能电视'
        : '当前浏览器未提供原生投屏接口，请使用下方外部播放器或复制地址投屏';

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/70 animate-fade-in" onClick={onClose} aria-hidden />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="投屏到电视或外部设备"
        className="relative bg-surface-raised border border-line rounded-xl w-full max-w-md shadow-2xl p-5 animate-slide-up max-h-[85vh] overflow-y-auto"
      >
        {/* 标题栏 */}
        <div className="flex items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2 min-w-0">
            <Icon name="cast" className="w-5 h-5 text-accent shrink-0" />
            <h2 className="text-base font-semibold text-content truncate">投屏选项</h2>
          </div>
          <button
            type="button"
            className="p-1.5 rounded-md text-muted hover:text-content hover:bg-hover transition-colors"
            onClick={onClose}
            aria-label="关闭"
          >
            <Icon name="close" className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-4">
          {/* 1. 浏览器原生投屏 */}
          <section className="rounded-lg border border-line bg-surface p-3.5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-sm font-medium text-content">{nativeLabel}</h3>
                <p className="text-xs text-muted mt-1 leading-relaxed">{nativeDesc}</p>
              </div>
              <button
                type="button"
                disabled={casting || nativeMode === 'none'}
                onClick={() => void handleNativeCast()}
                className={cn(
                  'btn-primary btn-sm shrink-0',
                  nativeMode === 'none' && 'opacity-50 cursor-not-allowed'
                )}
              >
                {casting ? '搜索中...' : '立即投屏'}
              </button>
            </div>
            {nativeHint && (
              <p className="text-xs text-warning mt-2.5 leading-relaxed">{nativeHint}</p>
            )}
          </section>

          {/* 2. 外部播放器唤起（支持 DLNA / Chromecast / AirPlay） */}
          {externalPlayers.length > 0 && (
            <section>
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-xs font-medium text-muted">外部播放器打开（支持 DLNA 投屏）</h3>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {externalPlayers.map((player) => (
                  <a
                    key={player.id}
                    href={player.href}
                    className="flex flex-col items-start rounded-lg border border-line bg-surface px-3 py-2 hover:border-accent/60 hover:bg-hover transition-colors"
                  >
                    <span className="text-xs font-medium text-content">{player.name}</span>
                    <span className="text-[10px] text-faint mt-0.5 truncate w-full">{player.platform}</span>
                  </a>
                ))}
              </div>
            </section>
          )}

          {/* 3. 复制播放直链 */}
          <section>
            <div className="flex items-center justify-between mb-1.5">
              <h3 className="text-xs font-medium text-muted">复制播放直链</h3>
              <span className="text-[10px] text-faint">可用于乐播投屏 / Web Video Caster / 电视播放器</span>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={url}
                onFocus={(e) => e.currentTarget.select()}
                className="flex-1 min-w-0 rounded-lg border border-line bg-chip px-2.5 py-1.5 text-xs text-content font-mono focus:outline-none focus:border-accent"
                aria-label="播放地址"
              />
              <button
                type="button"
                onClick={() => void handleCopyUrl()}
                className="btn-ghost btn-sm shrink-0"
              >
                <Icon name={copied ? 'check' : 'link'} className="w-3.5 h-3.5" />
                {copied ? '已复制' : '复制'}
              </button>
            </div>
          </section>
        </div>

        <p className="text-[11px] text-faint mt-4 leading-relaxed">
          提示：请确保手机/电脑与电视处于同一 Wi-Fi 局域网。若浏览器直投不可用，推荐复制地址到支持 DLNA 的投屏 App 播放。
        </p>
      </div>
    </div>
  );
}
