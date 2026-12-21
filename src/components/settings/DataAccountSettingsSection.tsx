import React, { useRef, useState } from 'react';
import { ArrowUpRight, Download, LogOut, RefreshCw, Sparkles, Trash2, Upload } from 'lucide-react';
import type { Challenge, Profile } from '../../types';
import {
  exportAllDataJSON,
  importAllDataJSON,
  MAX_BACKUP_BYTES,
  resetAllLocalData,
} from '../../lib/storage';
import { getSupabaseConfig } from '../../lib/supabase';
import { APP_VERSION } from '../../lib/version';
import type { CloudSyncStatus } from '../../hooks/useCloudSync';
import { Button } from '../ui/Button';

export interface DataAccountUpdateState {
  availableVersion?: string;
  checking: boolean;
  feedback: string | null;
  onCheckNow: () => void;
  onInstallUpdate: () => void;
}

interface DataAccountSettingsSectionProps {
  profile: Profile;
  challenges: Challenge[];
  authMode: 'supabase' | 'local';
  syncStatus?: CloudSyncStatus;
  updateState?: DataAccountUpdateState;
  onDeleteChallenge: (id: string) => Promise<void>;
  onLoadSampleArena: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onDataReset: () => Promise<void>;
  onDataImported?: (summary: string) => Promise<void>;
}

export const DataAccountSettingsSection: React.FC<DataAccountSettingsSectionProps> = ({
  profile,
  challenges,
  authMode,
  syncStatus,
  updateState,
  onDeleteChallenge,
  onLoadSampleArena,
  onSignOut,
  onDataReset,
  onDataImported,
}) => {
  const importInputRef = useRef<HTMLInputElement | null>(null);
  const [importFeedback, setImportFeedback] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);
  const supabaseConfig = getSupabaseConfig();

  const handleExportJSON = async () => {
    const json = await exportAllDataJSON();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vantage-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJSON = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImportFeedback(null);
    if (file.size > MAX_BACKUP_BYTES) {
      setImportFeedback({
        type: 'err',
        text: 'Backup file exceeds the 10 MB safety limit.',
      });
      return;
    }
    try {
      const text = await file.text();
      const res = await importAllDataJSON(text, profile.id);
      const summary = `Restored ${res.challengesCount} challenge(s), ${res.tasksCount} daily task(s), ${res.sessionsCount} session(s).`;
      setImportFeedback({ type: 'ok', text: summary });
      await onDataImported?.(summary);
    } catch (err) {
      setImportFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to import JSON backup.',
      });
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
      <div className="lg:col-span-6 space-y-6 flex flex-col justify-between">
        <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-stone)] p-5 sm:p-6 shadow-[var(--shadow-card)] space-y-4">
          <h3 className="text-base font-bold">Backup &amp; Sample Data</h3>
          <div className="flex flex-wrap gap-2.5">
            <Button variant="secondary" size="sm" onClick={handleExportJSON}>
              <Download className="w-3.5 h-3.5" />
              <span>Export Backup</span>
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => importInputRef.current?.click()}
            >
              <Upload className="w-3.5 h-3.5 text-[var(--accent)]" />
              <span>Import Backup</span>
            </Button>
            <input
              ref={importInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleImportJSON}
              className="hidden"
            />
            <Button variant="secondary" size="sm" onClick={onLoadSampleArena}>
              <Sparkles className="w-3.5 h-3.5 text-[var(--accent)]" />
              <span>Load 60-Day Sample</span>
            </Button>
          </div>
          {importFeedback && (
            <div
              role="status"
              className={`rounded-xl px-3.5 py-2 text-xs ${
                importFeedback.type === 'ok'
                  ? 'bg-[#84A98C]/15 text-[#3F6B4B]'
                  : 'bg-[#B4534A]/10 text-[#B4534A]'
              }`}
            >
              {importFeedback.text}
            </div>
          )}
        </div>

        <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-stone)] p-6 shadow-[var(--shadow-card)] space-y-4 flex-1 flex flex-col justify-between">
          <div className="space-y-2.5">
            <h3 className="text-base font-bold">Account</h3>

            <div className="space-y-1 text-xs">
              <div className="font-semibold text-[var(--text-ink)]">
                {authMode === 'supabase' && profile.email
                  ? profile.email
                  : profile.display_name || 'Guest Session'}
              </div>
              <div className="text-[var(--text-muted)]">
                {syncStatus?.isCloudActive
                  ? !syncStatus.online
                    ? 'Offline — changes are saved locally and sync when reconnected.'
                    : 'Synced automatically across your devices.'
                  : 'Guest session — progress saved on this device.'}
              </div>
              <div className="pt-1 flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono-num text-[11px] text-[var(--text-subtle)]">
                  Build v{APP_VERSION}
                </span>
                {updateState && (
                  <div className="flex items-center gap-2">
                    {updateState.availableVersion && (
                      <button
                        type="button"
                        onClick={updateState.onInstallUpdate}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#84A98C]/20 text-[#3F6B4B] border border-[#84A98C]/40 text-[11px] font-semibold hover:bg-[#84A98C]/30 cursor-pointer"
                      >
                        <span>
                          {updateState.availableVersion === 'latest'
                            ? 'Reload Update'
                            : `Get v${updateState.availableVersion}`}
                        </span>
                        <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={updateState.onCheckNow}
                      disabled={updateState.checking}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--bg-surface-muted)] border border-[var(--border-stone)] text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--text-ink)] cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw
                        className={`w-3 h-3 ${updateState.checking ? 'animate-spin' : ''}`}
                        aria-hidden="true"
                      />
                      <span>{updateState.checking ? 'Checking...' : 'Check Updates'}</span>
                    </button>
                  </div>
                )}
              </div>
              {updateState?.feedback && (
                <div className="text-[11px] text-[var(--accent-text)] font-medium pt-0.5">
                  {updateState.feedback}
                </div>
              )}
            </div>

            {syncStatus?.syncError && (
              <div
                role="alert"
                className="rounded-xl px-3.5 py-2.5 text-xs bg-[#B4534A]/10 text-[#B4534A] border border-[#B4534A]/20"
              >
                {syncStatus.syncError}
              </div>
            )}
          </div>

          <div className="flex flex-wrap gap-2.5 pt-4 border-t border-[var(--border-stone)]">
            <Button
              variant="danger"
              size="sm"
              onClick={async () => {
                if (
                  window.confirm(
                    'Clear all challenges, daily tasks, and focus sessions on this device?'
                  )
                ) {
                  await resetAllLocalData();
                  await onDataReset();
                }
              }}
            >
              Reset App Data
            </Button>
            <Button variant="secondary" size="sm" onClick={onSignOut}>
              <LogOut className="w-3.5 h-3.5" />
              <span>
                {authMode === 'local' && supabaseConfig.configured
                  ? 'Sign In'
                  : 'Log Out'}
              </span>
            </Button>
          </div>
        </div>
      </div>

      <div className="lg:col-span-6 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-stone)] p-6 shadow-[var(--shadow-card)] space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold">
            Saved Challenges ({challenges.length})
          </h3>
        </div>

        {challenges.length === 0 ? (
          <div className="py-12 text-center text-xs text-[var(--text-muted)] border border-dashed border-[var(--border-stone-strong)] rounded-xl">
            No challenges created yet.
          </div>
        ) : (
          <div className="space-y-2.5 max-h-[340px] overflow-y-auto pr-1">
            {challenges.map((c) => (
              <div
                key={c.id}
                className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--border-stone)] text-xs"
              >
                <div className="min-w-0">
                  <div className="font-bold text-sm text-[var(--text-ink)] truncate">
                    {c.name}
                  </div>
                  <div className="font-mono-num text-[11px] text-[var(--text-muted)] mt-0.5">
                    {c.total_days}d · {c.habits.length} habits · {c.status} · {c.start_date}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onDeleteChallenge(c.id)}
                  className="p-2 rounded-lg text-[var(--text-muted)] hover:text-[var(--danger)] hover:bg-[var(--danger-soft)] cursor-pointer shrink-0"
                  title="Delete challenge"
                  aria-label={`Delete challenge ${c.name}`}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
