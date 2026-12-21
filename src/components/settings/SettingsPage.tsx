import React, { useRef, useState } from 'react';
import {
  Bell,
  Database,
  Flame,
  Keyboard,
  Palette,
  User,
} from 'lucide-react';
import type { AppSettings, Challenge, Profile } from '../../types';
import type { ReminderContext } from '../../lib/notifications';
import type { CloudSyncStatus } from '../../hooks/useCloudSync';
import { gsap, MOTION_EASE, MOTION_TIMING, useGSAP, useReducedMotion } from '../../lib/motion';
import { ProfileSettingsSection } from './ProfileSettingsSection';
import { AppearanceSettingsSection } from './AppearanceSettingsSection';
import { QuotesSettingsSection } from './QuotesSettingsSection';
import { ShortcutsSettingsSection } from './ShortcutsSettingsSection';
import { RemindersSettingsSection } from './RemindersSettingsSection';
import {
  DataAccountSettingsSection,
  type DataAccountUpdateState,
} from './DataAccountSettingsSection';

interface SettingsPageProps {
  profile: Profile;
  settings: AppSettings;
  challenges: Challenge[];
  authMode: 'supabase' | 'local';
  syncStatus?: CloudSyncStatus;
  updateState?: DataAccountUpdateState;
  onUpdateProfile: (patch: Partial<Profile>) => Promise<void>;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onUpdateReminders: (patch: Partial<AppSettings['reminders']>) => void;
  reminderContext: ReminderContext;
  onDeleteChallenge: (id: string) => Promise<void>;
  onLoadSampleArena: () => Promise<void>;
  onTriggerQuote: () => void;
  onSignOut: () => Promise<void>;
  onDataReset: () => Promise<void>;
  onDataImported?: (summary: string) => Promise<void>;
}

type SettingsSection =
  | 'profile'
  | 'appearance'
  | 'quotes'
  | 'shortcuts'
  | 'reminders'
  | 'data';

const SECTIONS: {
  id: SettingsSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'profile', label: 'Profile', icon: User },
  { id: 'appearance', label: 'Appearance', icon: Palette },
  { id: 'quotes', label: 'Quotes', icon: Flame },
  { id: 'shortcuts', label: 'Shortcuts', icon: Keyboard },
  { id: 'reminders', label: 'Reminders', icon: Bell },
  { id: 'data', label: 'Data & Account', icon: Database },
];

export const SettingsPage: React.FC<SettingsPageProps> = React.memo(({
  profile,
  settings,
  challenges,
  authMode,
  syncStatus,
  updateState,
  onUpdateProfile,
  onUpdateSettings,
  onUpdateReminders,
  reminderContext,
  onDeleteChallenge,
  onLoadSampleArena,
  onTriggerQuote,
  onSignOut,
  onDataReset,
  onDataImported,
}) => {
  const [section, setSection] = useState<SettingsSection>('profile');
  const panelRef = useRef<HTMLDivElement | null>(null);
  const reducedMotion = useReducedMotion();

  useGSAP(
    () => {
      if (reducedMotion || !panelRef.current) return;
      gsap.fromTo(
        panelRef.current,
        { y: 8, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: MOTION_TIMING.micro * 1.25,
          ease: MOTION_EASE,
          overwrite: 'auto',
          clearProps: 'transform,opacity',
        }
      );
    },
    { scope: panelRef, dependencies: [section, reducedMotion] }
  );

  return (
    <div className="space-y-5 sm:space-y-6">
      <h1 className="font-display text-2xl sm:text-4xl font-bold text-[var(--text-ink)]">
        Settings
      </h1>

      <div
        role="tablist"
        aria-label="Settings Sections"
        className="flex items-center gap-2 overflow-x-auto pb-1 md:flex-wrap md:overflow-visible"
      >
        {SECTIONS.map((tab) => {
          const Icon = tab.icon;
          const active = section === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSection(tab.id)}
              className={`shrink-0 inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-xl text-xs font-semibold border transition-[background-color,color,border-color] duration-150 cursor-pointer ${
                active
                  ? 'bg-[#111113] text-[#FAF9F7] border-[#111113]'
                  : 'bg-[var(--bg-surface)] text-[var(--text-muted)] border-[var(--border-stone)] hover:text-[var(--text-ink)]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      <div ref={panelRef} role="tabpanel">
        {section === 'profile' && (
          <ProfileSettingsSection
            profile={profile}
            challengesCount={challenges.length}
            onUpdateProfile={onUpdateProfile}
          />
        )}

        {section === 'appearance' && (
          <AppearanceSettingsSection
            settings={settings}
            onUpdateSettings={onUpdateSettings}
          />
        )}

        {section === 'quotes' && (
          <QuotesSettingsSection
            settings={settings}
            authorName={profile.display_name}
            onUpdateSettings={onUpdateSettings}
            onTriggerQuote={onTriggerQuote}
          />
        )}

        {section === 'shortcuts' && (
          <ShortcutsSettingsSection shortcuts={settings.shortcuts} />
        )}

        {section === 'reminders' && (
          <RemindersSettingsSection
            reminders={settings.reminders}
            reminderContext={reminderContext}
            onUpdateReminders={onUpdateReminders}
          />
        )}

        {section === 'data' && (
          <DataAccountSettingsSection
            profile={profile}
            challenges={challenges}
            authMode={authMode}
            syncStatus={syncStatus}
            updateState={updateState}
            onDeleteChallenge={onDeleteChallenge}
            onLoadSampleArena={onLoadSampleArena}
            onSignOut={onSignOut}
            onDataReset={onDataReset}
            onDataImported={onDataImported}
          />
        )}
      </div>
    </div>
  );
});
