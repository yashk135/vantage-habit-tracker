import { useEffect } from 'react';
import type { ShortcutAction } from '../types';

function matchesCombo(e: KeyboardEvent, combo: string): boolean {
  const parts = combo
    .toLowerCase()
    .split('+')
    .map((p) => p.trim());

  const needCtrlOrMeta = parts.includes('ctrl') || parts.includes('cmd') || parts.includes('meta');
  const needAlt = parts.includes('alt') || parts.includes('opt');
  const needShift = parts.includes('shift');
  const keyPart = parts.find(
    (p) => !['ctrl', 'cmd', 'meta', 'alt', 'opt', 'shift'].includes(p)
  );

  if (!keyPart) return false;
  if (needCtrlOrMeta !== (e.ctrlKey || e.metaKey)) return false;
  if (needAlt !== e.altKey) return false;
  if (needShift !== e.shiftKey) return false;

  return e.key.toLowerCase() === keyPart.toLowerCase();
}

export function useKeyboard(
  shortcuts: Record<ShortcutAction, string>,
  handlers: Partial<Record<ShortcutAction, () => void>>,
  enabled = true
) {
  useEffect(() => {
    if (!enabled) return;

    function onKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      // Always allow Ctrl/Cmd+K even inside inputs; other shortcuts skip inputs
      for (const action of Object.keys(shortcuts) as ShortcutAction[]) {
        const combo = shortcuts[action];
        if (!combo) continue;
        if (isTyping && action !== 'command_palette') continue;
        if (matchesCombo(e, combo)) {
          e.preventDefault();
          handlers[action]?.();
          break;
        }
      }
    }

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [shortcuts, handlers, enabled]);
}
