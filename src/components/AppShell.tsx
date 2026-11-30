"use client";

import { useState } from "react";
import { Compass, Home } from "lucide-react";
import type { MatchDTO, PublicProfileDTO } from "@/lib/types";
import { DiscoverView } from "./DiscoverView";
import { HomePlaceholder } from "./HomePlaceholder";

type RootTab = "home" | "discover";

interface AppShellProps {
  initialProfiles: PublicProfileDTO[];
  initialSelf: PublicProfileDTO;
  initialMatches: MatchDTO[];
}

export function AppShell({
  initialProfiles,
  initialSelf,
  initialMatches,
}: AppShellProps) {
  const [activeTab, setActiveTab] = useState<RootTab>("discover");

  return (
    <div className="bg-desktop-grid min-h-dvh w-full bg-zinc-950 sm:flex sm:items-center sm:justify-center sm:py-4">
      <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col bg-zinc-950 sm:min-h-[760px] sm:h-[calc(100dvh-2rem)] sm:max-h-[880px] sm:overflow-hidden sm:rounded-[30px] sm:border sm:border-zinc-800/80 sm:shadow-[0_24px_80px_-16px_rgba(0,0,0,0.85)]">
        {/* Active Tab Viewport */}
        <main className="flex flex-1 flex-col overflow-hidden">
          {activeTab === "home" ? (
            <HomePlaceholder />
          ) : (
            <DiscoverView
              initialProfiles={initialProfiles}
              initialSelf={initialSelf}
              initialMatches={initialMatches}
            />
          )}
        </main>

        {/* Bottom Tab Bar */}
        <nav
          aria-label="Primary navigation"
          className="grid grid-cols-2 border-t border-zinc-800/80 bg-zinc-950/95 px-4 pt-2 pb-[max(0.65rem,env(safe-area-inset-bottom))] backdrop-blur-md"
        >
          <button
            type="button"
            onClick={() => setActiveTab("home")}
            aria-current={activeTab === "home" ? "page" : undefined}
            className={`flex flex-col items-center gap-1 rounded-xl py-1.5 text-[11px] font-medium transition ${
              activeTab === "home"
                ? "text-zinc-50"
                : "text-zinc-500 hover:text-zinc-300"
            }`}
          >
            <Home className="h-5 w-5" />
            <span>Home</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("discover")}
            aria-current={activeTab === "discover" ? "page" : undefined}
            className={`flex flex-col items-center gap-1 rounded-xl py-1.5 text-[11px] font-medium transition ${
              activeTab === "discover"
                ? "text-rose-400"
                : "text-zinc-500 hover:text-zinc-300"
            }`}
          >
            <Compass className="h-5 w-5" />
            <span>Discover</span>
          </button>
        </nav>
      </div>
    </div>
  );
}

