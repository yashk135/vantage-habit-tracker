import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  ExternalLink,
  GripHorizontal,
  Timer as TimerIcon,
  X,
} from 'lucide-react';
import type { WidgetConfig } from '../../types';
import { formatClock } from '../../hooks/useTimer';

interface FloatingWidgetProps {
  config: WidgetConfig;
  onUpdateConfig: (patch: Partial<WidgetConfig>) => void;
  challengeName?: string;
  dayIndex: number;
  totalDays: number;
  todayPct: number;
  nextHabitName: string | null;
  timerRemainingSeconds: number;
  timerActive: boolean;
  onQuickCheck: () => Promise<void>;
  onOpenTimer: () => void;
}

export const FloatingWidget: React.FC<FloatingWidgetProps> = ({
  config,
  onUpdateConfig,
  challengeName,
  dayIndex,
  totalDays,
  todayPct,
  nextHabitName,
  timerRemainingSeconds,
  timerActive,
  onQuickCheck,
  onOpenTimer,
}) => {
  const [pipNotice, setPipNotice] = useState<string | null>(null);
  const [viewport, setViewport] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1280,
    h: typeof window !== 'undefined' ? window.innerHeight : 800,
  }));

  useEffect(() => {
    const onResize = () =>
      setViewport({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const dragState = useRef<{
    type: 'move' | 'resize';
    startX: number;
    startY: number;
    initX: number;
    initY: number;
    initW: number;
    initH: number;
  } | null>(null);

  if (!config.visible) return null;

  // Default centered cleanly at bottom of workspace (Wispr Flow style) so left sidebar, bottom mobile bar & right buttons stay clear
  const isMobileViewport = viewport.w < 768;
  const effectiveWidth = Math.min(config.width, Math.max(200, viewport.w - 16));
  const bottomSafeGap = isMobileViewport ? 72 : 16;
  const resolvedX =
    config.x >= 0
      ? Math.max(8, Math.min(config.x, Math.max(8, viewport.w - effectiveWidth - 12)))
      : Math.max(8, Math.round((viewport.w - effectiveWidth) / 2));
  const resolvedY =
    config.y >= 0
      ? Math.max(8, Math.min(config.y, Math.max(8, viewport.h - config.height - bottomSafeGap)))
      : Math.max(8, viewport.h - config.height - bottomSafeGap);

  const startPointer = (e: React.PointerEvent, type: 'move' | 'resize') => {
    e.preventDefault();
    e.stopPropagation();
    dragState.current = {
      type,
      startX: e.clientX,
      startY: e.clientY,
      initX: resolvedX,
      initY: resolvedY,
      initW: config.width,
      initH: config.height,
    };

    const onMove = (ev: PointerEvent) => {
      if (!dragState.current) return;
      const dx = ev.clientX - dragState.current.startX;
      const dy = ev.clientY - dragState.current.startY;
      if (dragState.current.type === 'move') {
        const nextX = Math.max(
          8,
          Math.min(window.innerWidth - config.width - 8, dragState.current.initX + dx)
        );
        const nextY = Math.max(
          8,
          Math.min(window.innerHeight - config.height - 8, dragState.current.initY + dy)
        );
        onUpdateConfig({ x: Math.round(nextX), y: Math.round(nextY) });
      } else {
        const nextW = Math.max(200, Math.min(460, dragState.current.initW + dx));
        const nextH = Math.max(108, Math.min(300, dragState.current.initH + dy));
        onUpdateConfig({ width: Math.round(nextW), height: Math.round(nextH) });
      }
    };

    const onUp = () => {
      dragState.current = null;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  // Desktop Always-On-Top Document Picture-in-Picture
  const popOutDesktopPiP = async () => {
    const docPip = (
      window as unknown as {
        documentPictureInPicture?: {
          requestWindow: (opts: { width: number; height: number }) => Promise<Window>;
        };
      }
    ).documentPictureInPicture;

    if (!docPip) {
      setPipNotice('Desktop pop-out requires Chrome/Edge 116+ on laptop.');
      setTimeout(() => setPipNotice(null), 3500);
      return;
    }

    try {
      const pipWin = await docPip.requestWindow({
        width: Math.max(240, config.width),
        height: Math.max(150, config.height),
      });
      pipWin.document.body.style.margin = '0';
      pipWin.document.body.style.background = '#111113';
      pipWin.document.body.style.color = '#FAF9F7';
      pipWin.document.body.style.fontFamily = 'Inter, system-ui, sans-serif';
      pipWin.document.body.innerHTML = `
        <div style="padding:14px;display:flex;flex-direction:column;justify-content:space-between;height:100vh;box-sizing:border-box;border:1px solid rgba(255,255,255,0.12);">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <span style="font-size:10px;letter-spacing:0.18em;color:#84A98C;font-weight:600;">VANTAGE · DAY ${dayIndex}/${totalDays}</span>
            <span style="font-size:12px;font-weight:600;">${todayPct}%</span>
          </div>
          <div>
            <div style="font-size:12px;color:#A1A1AA;margin-bottom:4px;">${challengeName || 'No Challenge'}</div>
            <div style="font-size:13px;font-weight:600;color:#FAF9F7;">${nextHabitName ? `Next: ${nextHabitName}` : 'All habits checked today'}</div>
          </div>
          <div style="display:flex;gap:8px;align-items:center;">
            <button id="pip-check" style="flex:1;padding:8px;border-radius:8px;border:none;background:#84A98C;color:#111113;font-weight:600;font-size:12px;cursor:pointer;">
              ${nextHabitName ? '✓ Complete Next Habit' : '✓ Day Complete'}
            </button>
          </div>
        </div>
      `;
      const btn = pipWin.document.getElementById('pip-check');
      btn?.addEventListener('click', () => {
        void onQuickCheck();
      });
    } catch {
      setPipNotice('Pop-out window was blocked by the browser.');
      setTimeout(() => setPipNotice(null), 3000);
    }
  };

  const compact = config.height < 138;

  // Compact docked 1-row bar on mobile (< 768px) so it never covers forms or cards mid-screen
  if (isMobileViewport) {
    return (
      <div
        style={{ opacity: config.opacity, bottom: 'calc(env(safe-area-inset-bottom) + 64px)' }}
        className="fixed left-3 right-3 z-20 h-11 rounded-xl bg-[#111113]/95 text-[#FAF9F7] border border-white/12 shadow-[var(--shadow-float)] px-2.5 flex items-center justify-between gap-2 backdrop-blur-md"
      >
        <div className="font-mono-num text-[10px] uppercase tracking-wider text-[#84A98C] shrink-0">
          {totalDays > 0 ? `D${dayIndex}` : 'DAY'} · {todayPct}%
        </div>

        <button
          type="button"
          onClick={() => void onQuickCheck()}
          disabled={!nextHabitName}
          className="flex-1 min-w-0 inline-flex items-center justify-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#84A98C] text-[#111113] text-[11px] font-semibold hover:opacity-90 disabled:opacity-45 transition-opacity cursor-pointer"
        >
          <Check className="w-3 h-3 stroke-[2.5] shrink-0" />
          <span className="truncate">
            {nextHabitName ? nextHabitName : 'All habits done'}
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenTimer}
          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white/10 text-[10px] font-mono-num text-[#FAF9F7] cursor-pointer shrink-0"
          title="Open Timer"
        >
          <TimerIcon className="w-3 h-3 text-[#84A98C]" />
          {timerActive && <span>{formatClock(timerRemainingSeconds)}</span>}
        </button>

        <button
          type="button"
          onClick={() => onUpdateConfig({ visible: false })}
          title="Hide widget"
          className="p-1 rounded-md text-[#A1A1AA] hover:text-white cursor-pointer shrink-0"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    );
  }

  return (
    <div
      style={{
        left: `${resolvedX}px`,
        top: `${resolvedY}px`,
        width: `${effectiveWidth}px`,
        height: `${config.height}px`,
        opacity: config.opacity,
      }}
      className="fixed z-30 rounded-2xl bg-[#111113] text-[#FAF9F7] border border-white/14 shadow-[var(--shadow-float)] flex flex-col justify-between p-3 select-none overflow-hidden backdrop-blur-md"
    >
      {/* Header: Drag Handle only on left area, independent clickable buttons on right */}
      <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-white/8">
        <div
          onPointerDown={(e) => startPointer(e, 'move')}
          className="flex-1 flex items-center gap-1.5 min-w-0 cursor-grab active:cursor-grabbing py-0.5 touch-none"
        >
          <GripHorizontal className="w-3.5 h-3.5 text-[#71717A] shrink-0" />
          <span className="font-mono-num text-[10px] uppercase tracking-widest text-[#84A98C] truncate">
            {totalDays > 0 ? `D${dayIndex}/${totalDays}` : 'VANTAGE'} · {todayPct}%
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={popOutDesktopPiP}
            title="Pop out desktop window"
            className="p-1 rounded-md text-[#A1A1AA] hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <ExternalLink className="w-3 h-3" />
          </button>
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => onUpdateConfig({ visible: false })}
            title="Hide widget (Alt+W)"
            className="p-1 rounded-md text-[#A1A1AA] hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="my-auto py-1 space-y-1">
        {!compact && (
          <div className="text-[11px] text-[#A1A1AA] truncate">
            {challengeName || 'No active challenge'}
          </div>
        )}
        <div className="text-xs font-medium text-[#FAF9F7] truncate">
          {nextHabitName ? `Next: ${nextHabitName}` : 'All daily habits done ✓'}
        </div>
        {pipNotice && (
          <div className="text-[10px] text-[#C79F59] leading-tight">
            {pipNotice}
          </div>
        )}
      </div>

      {/* Quick Actions Footer */}
      <div className="flex items-center justify-between gap-1.5 pt-1">
        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={() => void onQuickCheck()}
          disabled={!nextHabitName}
          className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#84A98C] text-[#111113] text-[11px] font-semibold hover:opacity-90 disabled:opacity-40 transition-opacity cursor-pointer truncate"
        >
          <Check className="w-3 h-3 stroke-[2.5] shrink-0" />
          <span className="truncate">{nextHabitName ? 'Check Next' : 'Done'}</span>
        </button>

        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={onOpenTimer}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-[11px] font-mono-num text-[#FAF9F7] cursor-pointer shrink-0"
        >
          <TimerIcon className="w-3 h-3 text-[#84A98C]" />
          <span>{timerActive ? formatClock(timerRemainingSeconds) : 'Timer'}</span>
        </button>
      </div>

      {/* Bottom-Right Corner Resize Handle */}
      <div
        onPointerDown={(e) => startPointer(e, 'resize')}
        title="Drag to resize widget"
        className="absolute right-0.5 bottom-0.5 w-4 h-4 cursor-nwse-resize flex items-end justify-end p-0.5 touch-none"
      >
        <span className="w-2 h-2 border-r-2 border-b-2 border-[#71717A] rounded-br-xs" />
      </div>
    </div>
  );
};
