"use client";

import { useState } from "react";

interface ProfileAvatarProps {
  src: string;
  name: string;
  className?: string;
  imgClassName?: string;
}

const FALLBACK_GRADIENTS = [
  "from-rose-500/30 via-fuchsia-500/20 to-zinc-900",
  "from-indigo-500/30 via-sky-500/20 to-zinc-900",
  "from-emerald-500/30 via-teal-500/20 to-zinc-900",
  "from-amber-500/30 via-orange-500/20 to-zinc-900",
  "from-violet-500/30 via-purple-500/20 to-zinc-900",
];

function pickGradient(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  }
  return FALLBACK_GRADIENTS[hash % FALLBACK_GRADIENTS.length];
}

function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function ProfileAvatar({
  src,
  name,
  className = "",
  imgClassName = "",
}: ProfileAvatarProps) {
  const [hasError, setHasError] = useState(false);

  if (hasError || !src) {
    return (
      <div
        role="img"
        aria-label={name}
        className={`flex items-center justify-center bg-gradient-to-br ${pickGradient(
          name
        )} text-zinc-100 font-semibold select-none ${className}`}
      >
        <span>{getInitials(name)}</span>
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden bg-zinc-900 ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt={name}
        draggable={false}
        onError={() => setHasError(true)}
        className={`h-full w-full object-cover select-none ${imgClassName}`}
      />
    </div>
  );
}

