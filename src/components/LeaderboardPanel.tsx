import React, { useMemo, useState } from 'react';
import { RefreshCw, Trophy, TrendingUp } from 'lucide-react';
import { TIER_CONFIG, toRomanNumeral } from '../engine/levelGenerator';
import type { LeaderboardRow, PlayerProgressState } from '../lib/gameRepository';

interface LeaderboardPanelProps {
  rows: LeaderboardRow[];
  loading: boolean;
  isOnline: boolean;
  progress: PlayerProgressState;
  onRefresh: () => void;
}

export const LeaderboardPanel: React.FC<LeaderboardPanelProps> = ({
  rows,
  loading,
  isOnline,
  progress,
  onRefresh,
}) => {
  const [scope, setScope] = useState<'global' | 'weekly'>('global');

  const sortedRows = useMemo(() => {
    const list = [...rows];
    list.sort((a, b) => (scope === 'weekly' ? b.weeklyScore - a.weeklyScore : b.score - a.score));
    return list;
  }, [rows, scope]);

  const myIndex = sortedRows.findIndex((r) => r.userId === progress.userId);
  const nextRival = myIndex > 0 ? sortedRows[myIndex - 1] : null;
  const myScore = scope === 'weekly' ? progress.weeklyScore : progress.totalScore;
  const rivalScore = nextRival ? (scope === 'weekly' ? nextRival.weeklyScore : nextRival.score) : 0;
  const pointsToBeat = nextRival ? Math.max(1, rivalScore - myScore + 1) : 0;

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-[#1B1F2A] border border-neutral-200 dark:border-[#2A303E] rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-medium text-neutral-500 dark:text-[#939AB0]">
            <TrendingUp className="w-4 h-4 text-[#111318] dark:text-[#F3F4F6]" />
            <span>Beat Next Rival</span>
            <span aria-hidden="true">·</span>
            <span>{scope === 'weekly' ? 'Weekly Sprint' : 'Global All-Time'}</span>
          </div>
          {myIndex === 0 && sortedRows.length > 0 ? (
            <h2 className="font-display text-2xl font-semibold text-[#111318] dark:text-[#F3F4F6]">
              You hold Rank #1 with {myScore.toLocaleString()} pts
            </h2>
          ) : nextRival ? (
            <h2 className="font-display text-2xl font-semibold text-[#111318] dark:text-[#F3F4F6]">
              {pointsToBeat.toLocaleString()} pts needed to overtake {nextRival.nickname} (Rank #{myIndex})
            </h2>
          ) : (
            <h2 className="font-display text-2xl font-semibold text-[#111318] dark:text-[#F3F4F6]">
              {progress.nickname} · {myScore.toLocaleString()} pts · Level {progress.highestLevel}
            </h2>
          )}
          <p className="text-sm text-neutral-500 dark:text-[#939AB0]">
            {isOnline
              ? 'Scores, level progress, and accuracy stats sync automatically via Cloud Firestore.'
              : 'Offline mode active. Your progress is cached locally and will sync when reconnected.'}
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div className="flex items-center gap-1 p-1 bg-neutral-100 dark:bg-[#161922] rounded-lg border border-neutral-200 dark:border-[#2A303E]">
            <button
              type="button"
              onClick={() => setScope('global')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                scope === 'global'
                  ? 'bg-white dark:bg-[#252B3B] text-[#111318] dark:text-[#F3F4F6] shadow-xs'
                  : 'text-neutral-500 dark:text-[#939AB0]'
              }`}
            >
              Global
            </button>
            <button
              type="button"
              onClick={() => setScope('weekly')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                scope === 'weekly'
                  ? 'bg-white dark:bg-[#252B3B] text-[#111318] dark:text-[#F3F4F6] shadow-xs'
                  : 'text-neutral-500 dark:text-[#939AB0]'
              }`}
            >
              Weekly
            </button>
          </div>

          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="px-3.5 py-2 rounded-lg border border-neutral-200 dark:border-[#2E3545] text-xs font-semibold text-[#111318] dark:text-[#F3F4F6] hover:bg-neutral-50 dark:hover:bg-[#252B3B] transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      <div className="bg-white dark:bg-[#1B1F2A] border border-neutral-200 dark:border-[#2A303E] rounded-2xl overflow-hidden">
        {loading && sortedRows.length === 0 ? (
          <div className="p-10 text-center text-sm text-neutral-500 dark:text-[#939AB0]">
            Loading Cloud Firestore leaderboard...
          </div>
        ) : sortedRows.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <Trophy className="w-8 h-8 text-neutral-300 dark:text-[#4F5669] mx-auto" />
            <h3 className="font-display text-xl font-semibold text-[#111318] dark:text-[#F3F4F6]">
              No synced leaderboard entries yet
            </h3>
            <p className="text-sm text-neutral-500 dark:text-[#939AB0] max-w-md mx-auto">
              Clear Level 1 to publish your first score to Cloud Firestore.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-neutral-200 dark:border-[#2A303E] bg-neutral-50 dark:bg-[#161922] text-xs font-semibold text-neutral-500 dark:text-[#939AB0]">
                  <th className="py-3.5 px-5">Rank</th>
                  <th className="py-3.5 px-4">Player</th>
                  <th className="py-3.5 px-4">Tier</th>
                  <th className="py-3.5 px-4 text-right">Level</th>
                  <th className="py-3.5 px-4 text-right">Flawless</th>
                  <th className="py-3.5 px-4 text-right">Accuracy</th>
                  <th className="py-3.5 px-5 text-right">{scope === 'weekly' ? 'Weekly Pts' : 'Total Pts'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 dark:divide-[#252B39] text-sm">
                {sortedRows.map((row, idx) => {
                  const isMe = row.userId === progress.userId;
                  const scoreVal = scope === 'weekly' ? row.weeklyScore : row.score;
                  return (
                    <tr
                      key={row.userId}
                      className={
                        isMe
                          ? 'bg-neutral-100/80 dark:bg-[#252B39] font-medium'
                          : 'hover:bg-neutral-50 dark:hover:bg-[#212634]'
                      }
                    >
                      <td className="py-3.5 px-5 font-mono tabular-nums text-neutral-500 dark:text-[#939AB0]">
                        #{idx + 1}
                      </td>
                      <td className="py-3.5 px-4 text-[#111318] dark:text-[#F3F4F6]">
                        {row.nickname}
                        {isMe && (
                          <span className="ml-2 text-xs text-neutral-500 dark:text-[#939AB0] font-semibold">
                            (You)
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-neutral-500 dark:text-[#939AB0]">
                        {row.ascensionRank > 0
                          ? `Ascension ${toRomanNumeral(row.ascensionRank)}`
                          : TIER_CONFIG[row.tier]?.label || 'Easy'}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#111318] dark:text-[#F3F4F6]">
                        {row.highestLevel}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#111318] dark:text-[#F3F4F6]">
                        {row.flawlessCount}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-neutral-500 dark:text-[#939AB0]">
                        {row.accuracyAvg.toFixed(1)}%
                      </td>
                      <td className="py-3.5 px-5 text-right font-mono font-bold tabular-nums text-[#111318] dark:text-[#F3F4F6]">
                        {scoreVal.toLocaleString()}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
