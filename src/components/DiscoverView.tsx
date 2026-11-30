"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AlertCircle, Lock, RotateCcw, X } from "lucide-react";
import type {
  MatchDTO,
  PublicProfileDTO,
  SwipeAction,
  SwipeResponse,
} from "@/lib/types";
import { MatchModal } from "./MatchModal";
import { MatchesList } from "./MatchesList";
import { SwipeDeck } from "./SwipeDeck";

type DiscoverSubTab = "swipe" | "matches";

interface DiscoverViewProps {
  initialProfiles: PublicProfileDTO[];
  initialSelf: PublicProfileDTO;
  initialMatches: MatchDTO[];
}

export function DiscoverView({
  initialProfiles,
  initialSelf,
  initialMatches,
}: DiscoverViewProps) {
  const [subTab, setSubTab] = useState<DiscoverSubTab>("swipe");
  const [profiles, setProfiles] = useState<PublicProfileDTO[]>(initialProfiles);
  const [matches, setMatches] = useState<MatchDTO[]>(initialMatches);
  const [exitDirection, setExitDirection] = useState<number>(0);
  const [celebratingMatch, setCelebratingMatch] = useState<MatchDTO | null>(null);
  const [isResetting, setIsResetting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const pendingSwipeIds = useRef<Set<string>>(new Set());

  const handleSwipe = useCallback(
    async (profile: PublicProfileDTO, action: SwipeAction) => {
      if (pendingSwipeIds.current.has(profile.id)) {
        return;
      }

      pendingSwipeIds.current.add(profile.id);
      setErrorMessage(null);
      setExitDirection(action === "like" ? 1 : -1);

      // Optimistically remove card immediately for 60fps responsiveness
      setProfiles((prev) => prev.filter((item) => item.id !== profile.id));

      try {
        const response = await fetch("/api/swipe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            targetProfileId: profile.id,
            action,
          }),
        });

        if (!response.ok) {
          const payload = (await response.json().catch(() => ({}))) as {
            error?: string;
            code?: string;
          };

          // Roll back card if server did not record the swipe
          if (payload.code !== "ALREADY_SWIPED") {
            setProfiles((prev) =>
              prev.some((p) => p.id === profile.id) ? prev : [profile, ...prev]
            );
          }

          setErrorMessage(
            payload.error ?? "Could not save your swipe. Please try again."
          );
          return;
        }

        const result = (await response.json()) as SwipeResponse;

        if (result.matched && result.match) {
          const newMatch = result.match;
          setMatches((prev) =>
            prev.some((m) => m.id === newMatch.id) ? prev : [newMatch, ...prev]
          );
          setCelebratingMatch(newMatch);
        }
      } catch {
        setProfiles((prev) =>
          prev.some((p) => p.id === profile.id) ? prev : [profile, ...prev]
        );
        setErrorMessage("Network error while saving swipe. Card restored.");
      } finally {
        pendingSwipeIds.current.delete(profile.id);
      }
    },
    []
  );

  const handleResetDemo = useCallback(async () => {
    if (isResetting) return;
    setIsResetting(true);
    setErrorMessage(null);

    try {
      const response = await fetch("/api/reset", { method: "POST" });
      if (!response.ok) {
        throw new Error("Reset failed");
      }

      const data = (await response.json()) as {
        feed: { profiles: PublicProfileDTO[] };
        matches: { matches: MatchDTO[] };
      };

      setProfiles(data.feed.profiles);
      setMatches(data.matches.matches);
      setCelebratingMatch(null);
      setSubTab("swipe");
    } catch {
      setErrorMessage("Failed to reset demo data. Please try again.");
    } finally {
      setIsResetting(false);
    }
  }, [isResetting]);

  // Desktop keyboard shortcuts: ArrowLeft = Pass, ArrowRight = Like
  useEffect(() => {
    if (subTab !== "swipe" || celebratingMatch || profiles.length === 0) {
      return;
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }

      const topProfile = profiles[0];
      if (!topProfile) return;

      if (event.key === "ArrowLeft") {
        event.preventDefault();
        void handleSwipe(topProfile, "pass");
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        void handleSwipe(topProfile, "like");
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [subTab, celebratingMatch, profiles, handleSwipe]);

  return (
    <div className="flex flex-1 flex-col px-4 pt-4 pb-3">
      {/* Header */}
      <header className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-rose-500/30 bg-rose-500/15 text-rose-400">
            <Lock className="h-4 w-4" />
          </div>
          <div>
            <h1 className="text-base font-semibold tracking-tight text-zinc-50">
              Discover
            </h1>
            <p className="text-[11px] text-zinc-500">Double-blind matching</p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleResetDemo}
          disabled={isResetting}
          title="Reset swipes and matches back to demo seed state"
          className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900/80 px-2.5 py-1.5 text-xs font-medium text-zinc-400 transition hover:border-zinc-700 hover:text-zinc-100 disabled:opacity-50"
        >
          <RotateCcw className={`h-3.5 w-3.5 ${isResetting ? "animate-spin" : ""}`} />
          <span>Reset Demo</span>
        </button>
      </header>

      {/* Segmented Swipe / Matches toggle */}
      <div
        role="tablist"
        aria-label="Discover sections"
        className="mt-4 grid grid-cols-2 rounded-xl border border-zinc-800/80 bg-zinc-900/70 p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={subTab === "swipe"}
          onClick={() => setSubTab("swipe")}
          className={`rounded-lg py-1.5 text-xs font-medium transition ${
            subTab === "swipe"
              ? "bg-zinc-800 text-zinc-50 shadow-sm"
              : "text-zinc-400 hover:text-zinc-200"
          }`}
        >
          Swipe{profiles.length > 0 ? ` (${profiles.length})` : ""}
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={subTab === "matches"}
          onClick={() => setSubTab("matches")}
          className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-medium transition ${
            subTab === "matches"
              ? "bg-zinc-800 text-zinc-50 shadow-sm"
              : "text-zinc-400 hover:text-zinc-200"
          }`}
        >
          <span>Matches</span>
          <span
            className={`inline-flex min-w-5 items-center justify-center rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
              matches.length > 0
                ? "bg-rose-500/20 text-rose-300"
                : "bg-zinc-800 text-zinc-400"
            }`}
          >
            {matches.length}
          </span>
        </button>
      </div>

      {/* Error banner */}
      {errorMessage && (
        <div
          role="alert"
          className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
            <span>{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorMessage(null)}
            aria-label="Dismiss error"
            className="rounded p-0.5 text-rose-300 hover:bg-rose-500/20"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Main Content */}
      <div className="mt-2 flex flex-1 flex-col">
        {subTab === "swipe" ? (
          <SwipeDeck
            profiles={profiles}
            exitDirection={exitDirection}
            matchCount={matches.length}
            isResetting={isResetting}
            onSwipe={handleSwipe}
            onViewMatches={() => setSubTab("matches")}
            onReset={handleResetDemo}
          />
        ) : (
          <MatchesList
            matches={matches}
            onBackToSwipe={() => setSubTab("swipe")}
          />
        )}
      </div>

      <MatchModal
        match={celebratingMatch}
        self={initialSelf}
        onViewMatches={() => {
          setCelebratingMatch(null);
          setSubTab("matches");
        }}
        onKeepDiscovering={() => setCelebratingMatch(null)}
      />
    </div>
  );
}

