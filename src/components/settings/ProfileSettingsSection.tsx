import React, { useEffect, useState } from 'react';
import { Users } from 'lucide-react';
import type { Profile } from '../../types';
import { sanitizeHandle, sanitizeText } from '../../lib/validation';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';

interface ProfileSettingsSectionProps {
  profile: Profile;
  challengesCount: number;
  onUpdateProfile: (patch: Partial<Profile>) => Promise<void>;
}

export const ProfileSettingsSection: React.FC<ProfileSettingsSectionProps> = ({
  profile,
  challengesCount,
  onUpdateProfile,
}) => {
  const [displayName, setDisplayName] = useState(profile.display_name);
  const [handle, setHandle] = useState(profile.handle);
  const [bio, setBio] = useState(profile.bio);
  const [oath, setOath] = useState(profile.oath);
  const [isPublic, setIsPublic] = useState(profile.is_public);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    setDisplayName(profile.display_name);
    setHandle(profile.handle);
    setBio(profile.bio);
    setOath(profile.oath);
    setIsPublic(profile.is_public);
  }, [profile]);

  const saveProfileForm = async (e: React.FormEvent) => {
    e.preventDefault();
    await onUpdateProfile({
      display_name: sanitizeText(displayName, 80, 'Challenger'),
      handle: sanitizeHandle(handle, 'challenger'),
      bio: sanitizeText(bio, 400, '', { preserveNewlines: true }),
      oath: sanitizeText(oath, 240, ''),
      is_public: isPublic,
    });
    setSavedMsg('Saved');
    setTimeout(() => setSavedMsg(null), 2200);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
      <form
        onSubmit={saveProfileForm}
        className="lg:col-span-7 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-stone)] p-6 shadow-[var(--shadow-card)] space-y-5 flex flex-col justify-between"
      >
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Display Name"
              maxLength={80}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
            />
            <Input
              label="Handle"
              maxLength={32}
              value={handle}
              onChange={(e) => setHandle(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="profile-motto"
              className="text-xs font-medium tracking-wide text-[var(--text-muted)] uppercase block"
            >
              Personal Motto
            </label>
            <input
              id="profile-motto"
              type="text"
              maxLength={240}
              value={oath}
              onChange={(e) => setOath(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-[var(--bg-surface)] border border-[var(--border-stone-strong)] focus:outline-none focus:border-[var(--accent)]"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="profile-bio"
              className="text-xs font-medium tracking-wide text-[var(--text-muted)] uppercase block"
            >
              Bio
            </label>
            <textarea
              id="profile-bio"
              rows={4}
              maxLength={400}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-[var(--bg-surface)] border border-[var(--border-stone-strong)] focus:outline-none focus:border-[var(--accent)]"
            />
          </div>

          <label className="flex items-center gap-3 p-3.5 rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--border-stone)] cursor-pointer">
            <input
              type="checkbox"
              checked={isPublic}
              onChange={(e) => setIsPublic(e.target.checked)}
              className="accent-[var(--accent)]"
            />
            <span className="text-xs font-semibold">
              Public Challenger Profile
            </span>
          </label>
        </div>

        <div className="flex items-center justify-between pt-2">
          <span role="status" className="text-xs text-[var(--accent-text)] font-semibold">
            {savedMsg ?? ''}
          </span>
          <Button type="submit" variant="primary">
            Save Profile
          </Button>
        </div>
      </form>

      <div className="lg:col-span-5 rounded-2xl bg-[#111113] text-[#FAF9F7] border border-white/10 p-6 sm:p-8 flex flex-col justify-between gap-6">
        <div className="space-y-5">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-2 text-xs font-mono-num text-[#84A98C]">
              <Users className="w-4 h-4" />
              <span>Profile Card Preview</span>
            </span>
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono-num uppercase bg-white/10 text-[#D4D4D8]">
              {profile.subscription_tier}
            </span>
          </div>

          <div className="flex items-center gap-4 pt-2">
            <div className="w-14 h-14 rounded-2xl bg-[#1C1C20] border border-white/15 flex items-center justify-center font-display text-2xl font-bold text-[#84A98C]">
              {(displayName || 'C').slice(0, 1).toUpperCase()}
            </div>
            <div>
              <div className="font-display text-2xl font-bold">
                {displayName || 'Challenger'}
              </div>
              <div className="font-mono-num text-xs text-[#A1A1AA]">
                @{handle || 'challenger'} · {isPublic ? 'Public' : 'Private'}
              </div>
            </div>
          </div>

          <p className="text-sm text-[#D4D4D8] leading-relaxed">
            {bio || 'Add your bio on the left to show competitors who you are.'}
          </p>

          <div className="rounded-xl bg-[#18181B] border border-white/10 p-4 text-xs text-[#A1A1AA]">
            “{oath || 'No shortcuts.'}”
          </div>
        </div>

        <div className="pt-4 border-t border-white/10 flex items-center justify-between text-xs text-[#71717A] font-mono-num">
          <span>{isPublic ? 'Public profile enabled' : 'Private workspace'}</span>
          <span>{challengesCount} Challenge(s)</span>
        </div>
      </div>
    </div>
  );
};
