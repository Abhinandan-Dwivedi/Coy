import { AppShell } from "@/components/AppShell";
import { getDb } from "@/lib/db";
import { getFeed, getMatches } from "@/services/discover";

export const dynamic = "force-dynamic";

export default function Page() {
  const db = getDb();
  const feed = getFeed(db);
  const { matches } = getMatches(db);

  return (
    <AppShell
      initialProfiles={feed.profiles}
      initialSelf={feed.self}
      initialMatches={matches}
    />
  );
}

