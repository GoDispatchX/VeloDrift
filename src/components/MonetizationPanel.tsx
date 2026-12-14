import React from 'react';
import { Gift, ShieldCheck, Sparkles, Tv } from 'lucide-react';
import type { PlayerProgressState } from '../lib/gameRepository';

interface MonetizationPanelProps {
  progress: PlayerProgressState;
  onTriggerRewardHints: () => void;
  onTriggerInterstitialPreview: () => void;
  onToggleAdFree: () => void;
  onGrantBonusPack: () => void;
}

export const MonetizationPanel: React.FC<MonetizationPanelProps> = ({
  progress,
  onTriggerRewardHints,
  onTriggerInterstitialPreview,
  onToggleAdFree,
  onGrantBonusPack,
}) => {
  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-[#1B1F2A] border border-neutral-200 dark:border-[#2A303E] rounded-2xl p-6 space-y-2">
        <h2 className="font-display text-3xl font-semibold text-[#111318] dark:text-[#F3F4F6]">
          VeloDrift Store &amp; AdMob Hooks
        </h2>
        <p className="text-sm text-neutral-500 dark:text-[#939AB0]">
          Google AdMob Rewarded &amp; Interstitial placements paired with Firestore-synced Ad-Free and Hint Credit entitlements.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div className="bg-white dark:bg-[#1B1F2A] border border-neutral-200 dark:border-[#2A303E] rounded-2xl p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-2">
            <div className="w-10 h-10 rounded-xl bg-neutral-100 dark:bg-[#252B3B] text-[#111318] dark:text-[#F3F4F6] flex items-center justify-center">
              <Gift className="w-5 h-5" />
            </div>
            <h3 className="font-display text-xl font-semibold text-[#111318] dark:text-[#F3F4F6]">
              Rewarded Ad: +3 Hints
            </h3>
            <p className="text-sm text-neutral-500 dark:text-[#939AB0]">
              Earn 3 Hint credits or an Accuracy Revive through an opt-in Rewarded Ad placement.
            </p>
            <div className="text-xs text-neutral-500 dark:text-[#939AB0] font-mono tabular-nums pt-1">
              Current Hint Balance: {progress.hintCredits}
            </div>
          </div>
          <button
            type="button"
            onClick={onTriggerRewardHints}
            className="w-full py-2.5 px-4 rounded-xl bg-[#111318] dark:bg-[#F3F4F6] hover:opacity-90 text-white dark:text-[#161922] text-sm font-semibold transition-opacity cursor-pointer"
          >
            Preview Rewarded Ad (+3 Hints)
          </button>
        </div>

        <div className="bg-white dark:bg-[#1B1F2A] border border-neutral-200 dark:border-[#2A303E] rounded-2xl p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-2">
            <div className="w-10 h-10 rounded-xl bg-neutral-100 dark:bg-[#252B3B] text-[#111318] dark:text-[#F3F4F6] flex items-center justify-center">
              <Tv className="w-5 h-5" />
            </div>
            <h3 className="font-display text-xl font-semibold text-[#111318] dark:text-[#F3F4F6]">
              Interstitial Cadence
            </h3>
            <p className="text-sm text-neutral-500 dark:text-[#939AB0]">
              Calm interstitial triggers once every 5 cleared levels and automatically skips when Ad-Free is active.
            </p>
            <div className="text-xs text-neutral-500 dark:text-[#939AB0] font-mono tabular-nums pt-1">
              Set Progress: {progress.interstitialCounter % 5} / 5 levels
            </div>
          </div>
          <button
            type="button"
            onClick={onTriggerInterstitialPreview}
            className="w-full py-2.5 px-4 rounded-xl border border-neutral-200 dark:border-[#2E3545] hover:bg-neutral-50 dark:hover:bg-[#252B3B] text-[#111318] dark:text-[#F3F4F6] text-sm font-semibold transition-colors cursor-pointer"
          >
            Test Interstitial Hook
          </button>
        </div>

        <div className="bg-white dark:bg-[#1B1F2A] border border-neutral-200 dark:border-[#2A303E] rounded-2xl p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-2">
            <div className="w-10 h-10 rounded-xl bg-neutral-100 dark:bg-[#252B3B] text-[#111318] dark:text-[#F3F4F6] flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <h3 className="font-display text-xl font-semibold text-[#111318] dark:text-[#F3F4F6]">
              Ad-Free &amp; Starter Pack
            </h3>
            <p className="text-sm text-neutral-500 dark:text-[#939AB0]">
              Persists <span className="font-mono text-xs">adFree</span> and <span className="font-mono text-xs">hintCredits</span> in Cloud Firestore.
            </p>
            <div className="text-xs text-neutral-500 dark:text-[#939AB0] pt-1">
              Status:{' '}
              <span className="font-semibold text-[#111318] dark:text-[#F3F4F6]">
                {progress.adFree ? 'Ad-Free Active' : 'Standard Free Tier'}
              </span>
            </div>
          </div>
          <div className="space-y-2">
            <button
              type="button"
              onClick={onToggleAdFree}
              className="w-full py-2.5 px-4 rounded-xl bg-[#111318] dark:bg-[#F3F4F6] text-white dark:text-[#161922] text-sm font-semibold transition-opacity cursor-pointer hover:opacity-90"
            >
              {progress.adFree ? 'Ad-Free Enabled (Toggle)' : 'Unlock Ad-Free + 25 Hints'}
            </button>
            <button
              type="button"
              onClick={onGrantBonusPack}
              className="w-full py-2 px-4 rounded-xl border border-neutral-200 dark:border-[#2E3545] text-xs font-semibold text-[#111318] dark:text-[#F3F4F6] hover:bg-neutral-50 dark:hover:bg-[#252B3B] cursor-pointer flex items-center justify-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Add +10 Hint Credits (Test IAP)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
