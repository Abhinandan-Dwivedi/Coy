"use client";

import { useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Heart, MapPin, Sparkles, X } from "lucide-react";
import type { MatchDTO, PublicProfileDTO } from "@/lib/types";
import { ProfileAvatar } from "./ProfileAvatar";

interface MatchModalProps {
  match: MatchDTO | null;
  self: PublicProfileDTO | null;
  onViewMatches: () => void;
  onKeepDiscovering: () => void;
}

export function MatchModal({
  match,
  self,
  onViewMatches,
  onKeepDiscovering,
}: MatchModalProps) {
  useEffect(() => {
    if (!match) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        onKeepDiscovering();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [match, onKeepDiscovering]);

  return (
    <AnimatePresence>
      {match && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="match-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/85 p-4 backdrop-blur-md"
        >
          <motion.div
            initial={{ scale: 0.9, y: 20, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            exit={{ scale: 0.94, y: 12, opacity: 0 }}
            transition={{ type: "spring", stiffness: 320, damping: 24 }}
            className="relative w-full max-w-sm overflow-hidden rounded-3xl border border-zinc-800 bg-zinc-900 p-6 text-center shadow-[0_24px_80px_-12px_rgba(244,63,94,0.35)]"
          >
            {/* Ambient radial glow */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-24 left-1/2 h-48 w-64 -translate-x-1/2 rounded-full bg-rose-500/25 blur-3xl"
            />

            <button
              type="button"
              onClick={onKeepDiscovering}
              aria-label="Close match dialog"
              className="absolute top-4 right-4 rounded-full p-1.5 text-zinc-400 transition hover:bg-zinc-800 hover:text-zinc-100"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="relative flex flex-col items-center">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/30 bg-rose-500/10 px-3 py-1 text-xs font-medium text-rose-300">
                <Sparkles className="h-3.5 w-3.5" />
                <span>Mutual Crush</span>
              </div>

              <h2
                id="match-modal-title"
                className="mt-4 text-3xl font-bold tracking-tight text-white"
              >
                It&apos;s a match!
              </h2>
              <p className="mt-1.5 text-sm text-zinc-400">
                You and {match.profile.name} both liked each other.
              </p>

              {/* Overlapping avatars */}
              <div className="mt-7 flex items-center justify-center">
                <motion.div
                  initial={{ x: -24, rotate: -8 }}
                  animate={{ x: 6, rotate: -6 }}
                  transition={{ type: "spring", stiffness: 260, damping: 20 }}
                  className="h-24 w-24 overflow-hidden rounded-2xl border-2 border-zinc-800 shadow-xl"
                >
                  <ProfileAvatar
                    src={self?.photoUrl ?? ""}
                    name={self?.name ?? "You"}
                    className="h-full w-full text-xl"
                  />
                </motion.div>

                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ delay: 0.12, type: "spring", stiffness: 360 }}
                  className="z-10 -mx-2 flex h-10 w-10 items-center justify-center rounded-full border border-rose-400/50 bg-rose-500 text-white shadow-lg shadow-rose-500/40"
                >
                  <Heart className="h-5 w-5 fill-current" />
                </motion.div>

                <motion.div
                  initial={{ x: 24, rotate: 8 }}
                  animate={{ x: -6, rotate: 6 }}
                  transition={{ type: "spring", stiffness: 260, damping: 20 }}
                  className="h-24 w-24 overflow-hidden rounded-2xl border-2 border-rose-500/40 shadow-xl"
                >
                  <ProfileAvatar
                    src={match.profile.photoUrl}
                    name={match.profile.name}
                    className="h-full w-full text-xl"
                  />
                </motion.div>
              </div>

              <div className="mt-5 flex items-center gap-1.5 text-xs text-zinc-400">
                <MapPin className="h-3.5 w-3.5 text-rose-400" />
                <span>
                  {match.profile.name}, {match.profile.age} ·{" "}
                  {match.profile.location}
                </span>
              </div>

              <div className="mt-7 flex w-full flex-col gap-2.5">
                <button
                  type="button"
                  onClick={onViewMatches}
                  className="w-full rounded-xl bg-rose-500 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-rose-500/25 transition hover:bg-rose-400 active:scale-[0.99]"
                >
                  View Matches
                </button>
                <button
                  type="button"
                  onClick={onKeepDiscovering}
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-950/70 px-4 py-2.5 text-sm font-medium text-zinc-300 transition hover:border-zinc-700 hover:text-white"
                >
                  Keep Discovering
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

