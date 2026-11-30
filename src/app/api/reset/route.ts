import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-utils";
import { getDb } from "@/lib/db";
import { getFeed, getMatches, resetDemoState } from "@/services/discover";

export const dynamic = "force-dynamic";

export async function POST() {
  try {
    const db = getDb();
    resetDemoState(db);
    const feed = getFeed(db);
    const matches = getMatches(db);
    return NextResponse.json(
      { ok: true, feed, matches },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}

