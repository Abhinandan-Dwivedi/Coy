"use client";

import { AnimatePresence } from "framer-motion";
import { Heart, X } from "lucide-react";
import type { PublicProfileDTO, SwipeAction } from "@/lib/types";
import { EmptyFeedState } from "./EmptyFeedState";
import { ProfileCard } from "./ProfileCard";

interface SwipeDeckProps {
  profiles: PublicProfileDTO[];
  exitDirection: number;
  matchCount: number;
  isResetting: boolean;
  onSwipe: (profile: PublicProfileDTO, action: SwipeAction) => void;
  onViewMatches: () => void;
  onReset: () => void;
}

export function SwipeDeck({
  profiles,
  exitDirection,
  matchCount,
  isResetting,
  onSwipe,
  onViewMatches,
  onReset,
}: SwipeDeckProps) {
  const activeProfile = profiles[0];
  const nextProfile = profiles[1];

  return (
    <div className="flex flex-1 flex-col justify-between">
      {/* Card Stack (AnimatePresence stays mounted so the final card animates out) */}
      <div
        className={`relative mx-auto mt-2 w-full max-w-[380px] ${
          activeProfile ? "h-[440px] sm:h-[470px]" : "flex flex-1 flex-col"
        }`}
      >
        <AnimatePresence custom={exitDirection}>
          {nextProfile && (
            <ProfileCard
              key={nextProfile.id}
              profile={nextProfile}
              isTop={false}
              onSwipe={() => {}}
            />
          )}
          {activeProfile && (
            <ProfileCard
              key={activeProfile.id}
              profile={activeProfile}
              isTop={true}
              onSwipe={(action) => onSwipe(activeProfile, action)}
            />
          )}
        </AnimatePresence>

        {!activeProfile && (
          <EmptyFeedState
            matchCount={matchCount}
            isResetting={isResetting}
            onViewMatches={onViewMatches}
            onReset={onReset}
          />
        )}
      </div>

      {/* Action Controls */}
      {activeProfile && (
        <div className="mt-4 flex flex-col items-center gap-2.5 pb-1">
          <div className="flex items-center justify-center gap-6">
            <button
              type="button"
              onClick={() => onSwipe(activeProfile, "pass")}
              aria-label={`Pass on ${activeProfile.name}`}
              className="group flex h-14 w-14 items-center justify-center rounded-full border border-zinc-800 bg-zinc-900/90 text-zinc-400 shadow-lg transition-all duration-150 hover:scale-105 hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-400 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500/60"
            >
              <X className="h-6 w-6 transition-transform group-hover:scale-110" />
            </button>

            <button
              type="button"
              onClick={() => onSwipe(activeProfile, "like")}
              aria-label={`Like ${activeProfile.name}`}
              className="group flex h-16 w-16 items-center justify-center rounded-full border border-rose-500/30 bg-gradient-to-b from-rose-500 to-rose-600 text-white shadow-[0_10px_28px_-6px_rgba(244,63,94,0.55)] transition-all duration-150 hover:scale-105 hover:brightness-110 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
            >
              <Heart className="h-7 w-7 fill-current transition-transform group-hover:scale-110" />
            </button>
          </div>

          <p className="hidden text-[11px] text-zinc-500 sm:block">
            Use{" "}
            <kbd className="rounded border border-zinc-800 bg-zinc-900 px-1.5 py-0.5 text-[10px] text-zinc-400">
              ←
            </kbd>{" "}
            Pass or{" "}
            <kbd className="rounded border border-zinc-800 bg-zinc-900 px-1.5 py-0.5 text-[10px] text-zinc-400">
              →
            </kbd>{" "}
            Like · Drag card on touch
          </p>
        </div>
      )}
    </div>
  );
}
