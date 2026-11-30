"use client";

import { Heart, MapPin, ShieldCheck } from "lucide-react";
import type { MatchDTO } from "@/lib/types";
import { ProfileAvatar } from "./ProfileAvatar";

interface MatchesListProps {
  matches: MatchDTO[];
  onBackToSwipe: () => void;
}

function formatMatchedTime(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return "Matched recently";
  }

  const diffSeconds = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSeconds < 60) return "Matched just now";
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `Matched ${diffMinutes}m ago`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `Matched ${diffHours}h ago`;

  return `Matched ${date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  })}`;
}

export function MatchesList({ matches, onBackToSwipe }: MatchesListProps) {
  if (matches.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-zinc-800 bg-zinc-900 text-zinc-400">
          <Heart className="h-6 w-6" />
        </div>

        <h2 className="mt-5 text-lg font-semibold tracking-tight text-zinc-100">
          No mutual matches yet
        </h2>
        <p className="mt-2 max-w-xs text-sm leading-relaxed text-zinc-400">
          Only mutual likes appear here. Coy never reveals who liked you unless
          you like them back.
        </p>

        <button
          type="button"
          onClick={onBackToSwipe}
          className="mt-6 rounded-xl bg-zinc-100 px-5 py-2.5 text-sm font-medium text-zinc-950 transition hover:bg-white"
        >
          Start Discovering
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col overflow-y-auto pt-2 pb-4">
      <div className="mb-3 flex items-center justify-between px-1">
        <p className="text-xs font-medium text-zinc-400">
          {matches.length} mutual {matches.length === 1 ? "match" : "matches"}
        </p>
        <div className="inline-flex items-center gap-1 text-[11px] text-zinc-500">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
          <span>Double-blind verified</span>
        </div>
      </div>

      <ul className="space-y-2.5">
        {matches.map((match) => (
          <li
            key={match.id}
            className="flex items-center gap-3.5 rounded-2xl border border-zinc-800/80 bg-zinc-900/70 p-3 transition hover:border-zinc-700/80 hover:bg-zinc-900"
          >
            <ProfileAvatar
              src={match.profile.photoUrl}
              name={match.profile.name}
              className="h-14 w-14 shrink-0 rounded-xl border border-zinc-800 text-base"
            />

            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="truncate text-sm font-semibold text-zinc-100">
                  {match.profile.name},{" "}
                  <span className="font-normal text-zinc-400">
                    {match.profile.age}
                  </span>
                </h3>
                <span className="shrink-0 text-[11px] text-zinc-500">
                  {formatMatchedTime(match.matchedAt)}
                </span>
              </div>

              <div className="mt-0.5 flex items-center gap-1 text-xs text-zinc-400">
                <MapPin className="h-3 w-3 shrink-0 text-rose-400" />
                <span className="truncate">{match.profile.location}</span>
              </div>

              <p className="mt-1 truncate text-xs text-zinc-500">
                {match.profile.interests.slice(0, 3).join(" · ")}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

