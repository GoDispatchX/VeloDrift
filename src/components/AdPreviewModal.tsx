import React, { useEffect, useState } from 'react';

export interface ActiveAdRequest {
  kind: 'rewarded' | 'interstitial';
  title: string;
  rewardLabel: string;
  onComplete: () => void;
}

interface AdPreviewModalProps {
  request: ActiveAdRequest | null;
  onDismiss: () => void;
}

export const AdPreviewModal: React.FC<AdPreviewModalProps> = ({ request, onDismiss }) => {
  const [secondsLeft, setSecondsLeft] = useState(3);

  useEffect(() => {
    if (!request) return;
    setSecondsLeft(3);
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [request]);

  if (!request) return null;

  const canClaim = secondsLeft === 0;

  return (
    <div className="fixed inset-0 z-50 bg-[#111318]/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white dark:bg-[#1B1F2A] border border-neutral-200 dark:border-[#2A303E] rounded-2xl max-w-sm w-full p-6 space-y-5 shadow-2xl">
        <div className="flex items-center justify-between text-xs text-neutral-500 dark:text-[#939AB0]">
          <span>VeloDrift AdMob Hook</span>
          <span className="font-mono tabular-nums">
            {request.kind === 'rewarded' ? 'Rewarded Video' : 'Interstitial Break'}
          </span>
        </div>

        <div className="p-5 rounded-xl bg-[#111318] text-white space-y-2 text-center">
          <p className="font-display text-xl font-semibold">{request.title}</p>
          <p className="text-xs text-neutral-300">{request.rewardLabel}</p>
        </div>

        <div className="flex items-center gap-3">
          {request.kind === 'rewarded' && (
            <button
              type="button"
              onClick={onDismiss}
              className="flex-1 py-2.5 px-4 rounded-xl border border-neutral-200 dark:border-[#2E3545] text-xs font-semibold text-neutral-600 dark:text-[#939AB0] hover:bg-neutral-50 dark:hover:bg-[#252B3B] cursor-pointer"
            >
              Cancel
            </button>
          )}
          <button
            type="button"
            disabled={!canClaim}
            onClick={() => {
              request.onComplete();
              onDismiss();
            }}
            className="flex-1 py-2.5 px-4 rounded-xl bg-[#111318] dark:bg-[#F3F4F6] text-white dark:text-[#161922] text-sm font-semibold hover:opacity-90 disabled:opacity-50 cursor-pointer font-mono tabular-nums"
          >
            {canClaim
              ? request.kind === 'rewarded'
                ? 'Claim Reward'
                : 'Continue'
              : `Wait ${secondsLeft}s`}
          </button>
        </div>
      </div>
    </div>
  );
};
