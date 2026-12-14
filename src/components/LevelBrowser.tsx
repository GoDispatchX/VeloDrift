import React, { useMemo, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Lock, Sparkles } from 'lucide-react';
import {
  TIER_CONFIG,
  formatTierBadge,
  getTierForLevel,
  type DifficultyTier,
} from '../engine/levelGenerator';
import { SHAPE_LABELS, type ShapeKind } from '../engine/boardShapes';
import type { LocalLevelRecord } from '../lib/gameRepository';

interface LevelBrowserProps {
  highestLevel: number;
  currentLevel: number;
  levelRecords: Record<number, LocalLevelRecord>;
  previewAllUnlocked: boolean;
  onTogglePreviewAll: (val: boolean) => void;
  onSelectLevel: (levelNumber: number) => void;
}

const SHAPE_ROTATION: ShapeKind[] = [
  'diamond',
  'hexagon',
  'cross',
  'heart',
  'ring',
  'star',
  'shield',
];

export const LevelBrowser: React.FC<LevelBrowserProps> = ({
  highestLevel,
  currentLevel,
  levelRecords,
  previewAllUnlocked,
  onTogglePreviewAll,
  onSelectLevel,
}) => {
  const [activeTier, setActiveTier] = useState<DifficultyTier>(() => getTierForLevel(currentLevel));
  const [pageIndex, setPageIndex] = useState(0);
  const [jumpInput, setJumpInput] = useState('');

  const tierCfg = TIER_CONFIG[activeTier];
  const maxVisibleLevel =
    activeTier === 'ascension' ? Math.max(1075, highestLevel + 25) : tierCfg.maxLevel;
  const pageSize = 50;
  const totalPages = Math.ceil((maxVisibleLevel - tierCfg.minLevel + 1) / pageSize);

  const levelsOnPage = useMemo(() => {
    const start = tierCfg.minLevel + pageIndex * pageSize;
    const end = Math.min(maxVisibleLevel, start + pageSize - 1);
    const list: number[] = [];
    for (let i = start; i <= end; i++) list.push(i);
    return list;
  }, [tierCfg.minLevel, pageIndex, maxVisibleLevel]);

  const handleTierSwitch = (tier: DifficultyTier) => {
    setActiveTier(tier);
    setPageIndex(0);
  };

  const handleJump = (e: React.FormEvent) => {
    e.preventDefault();
    const num = parseInt(jumpInput, 10);
    if (!Number.isFinite(num) || num < 1 || num > 5000) return;
    if (!previewAllUnlocked && num > highestLevel) return;
    onSelectLevel(num);
  };

  const isAscensionUnlocked = highestLevel >= 1001 || previewAllUnlocked;

  return (
    <div className="bg-white dark:bg-[#1B1F2A] border border-neutral-200 dark:border-[#2A303E] rounded-2xl p-6 sm:p-8 space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-neutral-200 dark:border-[#2A303E] pb-5">
        <div>
          <h2 className="font-display text-3xl font-semibold text-[#111318] dark:text-[#F3F4F6]">
            1,000 Levels &amp; Ascension
          </h2>
          <p className="text-sm text-neutral-500 dark:text-[#939AB0] mt-1">
            Deterministic puzzles across seven geometric silhouettes. Clear Master Class (1,000) to enter Ascension I, II, III.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => onTogglePreviewAll(!previewAllUnlocked)}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              previewAllUnlocked
                ? 'bg-[#111318] dark:bg-[#F3F4F6] text-white dark:text-[#161922] border-[#111318] dark:border-[#F3F4F6]'
                : 'bg-neutral-50 dark:bg-[#232836] text-[#111318] dark:text-[#F3F4F6] border-neutral-200 dark:border-[#303748] hover:bg-neutral-100 dark:hover:bg-[#2A3040]'
            }`}
          >
            {previewAllUnlocked ? 'Preview Mode: All Tiers Open' : 'Unlock All Tiers for Preview'}
          </button>

          <form onSubmit={handleJump} className="flex items-center gap-2">
            <input
              type="number"
              min={1}
              max={5000}
              value={jumpInput}
              onChange={(e) => setJumpInput(e.target.value)}
              placeholder="Level #"
              className="w-24 px-3 py-2 text-sm bg-white dark:bg-[#161922] text-[#111318] dark:text-[#F3F4F6] border border-neutral-200 dark:border-[#2E3545] rounded-lg font-mono tabular-nums focus:outline-none focus:border-[#111318] dark:focus:border-[#F3F4F6]"
            />
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium bg-[#111318] dark:bg-[#F3F4F6] text-white dark:text-[#161922] rounded-lg hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap shrink-0"
            >
              Jump
            </button>
          </form>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 p-1 bg-neutral-100 dark:bg-[#161922] rounded-xl w-fit border border-neutral-200 dark:border-[#272D3B]">
        {(['easy', 'hard', 'master', 'ascension'] as DifficultyTier[]).map((tier) => {
          const cfg = TIER_CONFIG[tier];
          const rangeText = tier === 'ascension' ? '1001+' : `${cfg.minLevel}–${cfg.maxLevel}`;
          const active = activeTier === tier;
          return (
            <button
              key={tier}
              type="button"
              onClick={() => handleTierSwitch(tier)}
              className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-white dark:bg-[#252B3B] text-[#111318] dark:text-[#F3F4F6] shadow-xs'
                  : 'text-neutral-500 dark:text-[#939AB0] hover:text-[#111318] dark:hover:text-[#F3F4F6]'
              }`}
            >
              {cfg.label} ({rangeText})
            </button>
          );
        })}
      </div>

      {activeTier === 'ascension' && !isAscensionUnlocked ? (
        <div className="py-12 text-center border border-dashed border-neutral-300 dark:border-[#2E3545] rounded-xl bg-neutral-50 dark:bg-[#161922]/50 px-4">
          <Lock className="w-7 h-7 text-neutral-400 mx-auto mb-3" />
          <h3 className="font-display text-xl font-semibold text-[#111318] dark:text-[#F3F4F6]">
            Ascension Path Locked
          </h3>
          <p className="text-sm text-neutral-500 dark:text-[#939AB0] max-w-md mx-auto mt-1">
            Complete Level 1,000 in Master Class to unlock Ascension I, II, III progression, or toggle Preview Mode above.
          </p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-5 lg:grid-cols-10 gap-2.5">
            {levelsOnPage.map((lvl) => {
              const record = levelRecords[lvl];
              const unlocked = previewAllUnlocked || lvl <= highestLevel;
              const isCurrent = lvl === currentLevel;
              const shapeKind = SHAPE_ROTATION[(lvl - 1) % SHAPE_ROTATION.length];
              const shapeLabel = SHAPE_LABELS[shapeKind];

              return (
                <button
                  key={lvl}
                  type="button"
                  disabled={!unlocked}
                  onClick={() => onSelectLevel(lvl)}
                  title={lvl > 1000 ? formatTierBadge(lvl) : shapeLabel}
                  className={[
                    'min-h-[68px] p-2.5 rounded-xl border text-left transition-all flex flex-col justify-between',
                    unlocked
                      ? 'cursor-pointer'
                      : 'cursor-not-allowed opacity-45 bg-neutral-50 dark:bg-[#161922] border-neutral-200 dark:border-[#262C3A]',
                    isCurrent
                      ? 'border-[#111318] dark:border-[#F3F4F6] bg-neutral-100 dark:bg-[#252B3B]'
                      : unlocked
                      ? 'border-neutral-200 dark:border-[#2A303E] bg-white dark:bg-[#161922]/80 hover:border-neutral-400 dark:hover:border-[#4F586E]'
                      : '',
                  ].join(' ')}
                >
                  <div className="flex items-center justify-between w-full">
                    <span className="font-mono font-bold text-sm tabular-nums text-[#111318] dark:text-[#F3F4F6]">
                      {lvl}
                    </span>
                    {record?.flawless ? (
                      <Sparkles className="w-3.5 h-3.5 text-[#111318] dark:text-[#F3F4F6]" aria-label="Flawless clear" />
                    ) : record ? (
                      <Check className="w-3.5 h-3.5 text-neutral-500" aria-label="Cleared" />
                    ) : !unlocked ? (
                      <Lock className="w-3 h-3 text-neutral-400" aria-label="Locked" />
                    ) : null}
                  </div>
                  <span className="text-[11px] text-neutral-500 dark:text-[#939AB0] truncate w-full">
                    {lvl > 1000 ? formatTierBadge(lvl) : shapeLabel}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-neutral-200 dark:border-[#2A303E]">
            <span className="text-xs text-neutral-500 dark:text-[#939AB0] font-mono tabular-nums">
              Levels {levelsOnPage[0]}–{levelsOnPage[levelsOnPage.length - 1]}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={pageIndex === 0}
                onClick={() => setPageIndex((p) => Math.max(0, p - 1))}
                className="px-3 py-1.5 rounded-lg border border-neutral-200 dark:border-[#2E3545] text-xs font-medium text-[#111318] dark:text-[#F3F4F6] hover:bg-neutral-50 dark:hover:bg-[#242937] disabled:opacity-40 cursor-pointer flex items-center gap-1"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                Prev
              </button>
              <span className="text-xs font-mono tabular-nums text-neutral-500 dark:text-[#939AB0] px-2">
                {pageIndex + 1} / {totalPages}
              </span>
              <button
                type="button"
                disabled={pageIndex >= totalPages - 1}
                onClick={() => setPageIndex((p) => Math.min(totalPages - 1, p + 1))}
                className="px-3 py-1.5 rounded-lg border border-neutral-200 dark:border-[#2E3545] text-xs font-medium text-[#111318] dark:text-[#F3F4F6] hover:bg-neutral-50 dark:hover:bg-[#242937] disabled:opacity-40 cursor-pointer flex items-center gap-1"
              >
                Next
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
