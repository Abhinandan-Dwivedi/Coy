"use client";

import {
  motion,
  useMotionValue,
  usePresenceData,
  useTransform,
  type PanInfo,
} from "framer-motion";
import { MapPin } from "lucide-react";
import type { PublicProfileDTO, SwipeAction } from "@/lib/types";
import { ProfileAvatar } from "./ProfileAvatar";

interface ProfileCardProps {
  profile: PublicProfileDTO;
  isTop: boolean;
  onSwipe: (action: SwipeAction) => void;
}

const SWIPE_THRESHOLD = 105;
const VELOCITY_THRESHOLD = 480;

const cardVariants = {
  initial: {
    scale: 0.95,
    y: 12,
    opacity: 0.55,
  },
  active: {
    scale: 1,
    y: 0,
    opacity: 1,
    transition: {
      type: "spring" as const,
      stiffness: 340,
      damping: 28,
    },
  },
  exit: (direction: number) => ({
    x: direction * 440,
    rotate: direction * 18,
    opacity: 0,
    transition: {
      duration: 0.24,
      ease: [0.32, 0.72, 0, 1] as const,
    },
  }),
};

export function ProfileCard({ profile, isTop, onSwipe }: ProfileCardProps) {
  const presenceDirection = usePresenceData() as number | null;
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-220, 0, 220], [-14, 0, 14]);
  const likeOpacity = useTransform(x, [28, 110], [0, 1]);
  const passOpacity = useTransform(x, [-28, -110], [0, 1]);

  function handleDragEnd(
    _event: MouseEvent | TouchEvent | PointerEvent,
    info: PanInfo
  ) {
    if (!isTop) return;
    const offset = info.offset.x;
    const velocity = info.velocity.x;

    if (offset > SWIPE_THRESHOLD || velocity > VELOCITY_THRESHOLD) {
      onSwipe("like");
      return;
    }

    if (offset < -SWIPE_THRESHOLD || velocity < -VELOCITY_THRESHOLD) {
      onSwipe("pass");
    }
  }

  return (
    <motion.article
      custom={presenceDirection ?? 0}
      variants={cardVariants}
      initial={isTop ? "active" : "initial"}
      animate={isTop ? "active" : "initial"}
      exit="exit"
      style={isTop ? { x, rotate } : undefined}
      drag={isTop ? "x" : false}
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={0.85}
      dragSnapToOrigin
      onDragEnd={handleDragEnd}
      whileDrag={{ cursor: "grabbing" }}
      className={`absolute inset-0 flex flex-col overflow-hidden rounded-3xl border border-zinc-800/90 bg-zinc-900 shadow-[0_20px_50px_-12px_rgba(0,0,0,0.75)] select-none ${
        isTop ? "z-20 cursor-grab touch-pan-y" : "z-10 pointer-events-none"
      }`}
    >
      {/* Visual LIKE / PASS drag stamps */}
      {isTop && (
        <>
          <motion.div
            style={{ opacity: likeOpacity }}
            aria-hidden="true"
            className="pointer-events-none absolute top-6 left-6 z-30 -rotate-12 rounded-xl border-2 border-emerald-400 bg-emerald-500/15 px-3.5 py-1 text-lg font-extrabold tracking-widest text-emerald-300 backdrop-blur-sm"
          >
            LIKE
          </motion.div>
          <motion.div
            style={{ opacity: passOpacity }}
            aria-hidden="true"
            className="pointer-events-none absolute top-6 right-6 z-30 rotate-12 rounded-xl border-2 border-rose-400 bg-rose-500/15 px-3.5 py-1 text-lg font-extrabold tracking-widest text-rose-300 backdrop-blur-sm"
          >
            PASS
          </motion.div>
        </>
      )}

      {/* Profile visual */}
      <div className="relative h-[58%] w-full overflow-hidden bg-zinc-950">
        <ProfileAvatar
          src={profile.photoUrl}
          name={profile.name}
          className="h-full w-full text-4xl"
          imgClassName="object-top"
        />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-zinc-900 via-zinc-900/50 to-transparent" />

        <div className="absolute bottom-3 left-4 flex items-center gap-1.5 rounded-full border border-white/10 bg-zinc-950/75 px-2.5 py-1 text-xs font-medium text-zinc-200 backdrop-blur-md">
          <MapPin className="h-3.5 w-3.5 text-rose-400" />
          <span>{profile.location}</span>
        </div>
      </div>

      {/* Profile details */}
      <div className="flex flex-1 flex-col justify-between px-5 pt-3 pb-5">
        <div>
          <div className="flex items-baseline gap-2">
            <h2 className="text-2xl font-semibold tracking-tight text-zinc-50">
              {profile.name}
            </h2>
            <span className="text-xl font-normal text-zinc-400">
              {profile.age}
            </span>
          </div>

          <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-zinc-300">
            {profile.bio}
          </p>
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {profile.interests.map((interest) => (
            <span
              key={interest}
              className="rounded-full border border-zinc-800 bg-zinc-950/70 px-2.5 py-1 text-[11px] font-medium text-zinc-300"
            >
              {interest}
            </span>
          ))}
        </div>
      </div>
    </motion.article>
  );
}
