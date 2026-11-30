"use client";

import { RotateCcw, Sparkles, Users } from "lucide-react";

interface EmptyFeedStateProps {
  matchCount: number;
  isResetting: boolean;
  onViewMatches: () => void;
  onReset: () => void;
}

export function EmptyFeedState({
  matchCount,
  isResetting,
  onViewMatches,
  onReset,
}: EmptyFeedStateProps) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-zinc-800 bg-zinc-900 text-rose-400 shadow-inner">
        <Sparkles className="h-6 w-6" />
      </div>

      <h2 className="mt-5 text-lg font-semibold tracking-tight text-zinc-100">
        You&apos;ve seen everyone nearby
      </h2>
      <p className="mt-2 max-w-xs text-sm leading-relaxed text-zinc-400">
        New people join Coy every day. Your swipes stay completely private
        unless there&apos;s a mutual match.
      </p>

      <div className="mt-6 flex w-full max-w-xs flex-col gap-2.5">
        <button
          type="button"
          onClick={onViewMatches}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-zinc-100 px-4 py-2.5 text-sm font-medium text-zinc-950 transition hover:bg-white active:scale-[0.99]"
        >
          <Users className="h-4 w-4" />
          <span>View Matches ({matchCount})</span>
        </button>

        <button
          type="button"
          onClick={onReset}
          disabled={isResetting}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-zinc-800 bg-zinc-900 px-4 py-2.5 text-sm font-medium text-zinc-300 transition hover:border-zinc-700 hover:text-zinc-100 disabled:opacity-50"
        >
          <RotateCcw className={`h-4 w-4 ${isResetting ? "animate-spin" : ""}`} />
          <span>{isResetting ? "Resetting..." : "Reset Demo"}</span>
        </button>
      </div>
    </div>
  );
}

