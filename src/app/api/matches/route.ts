import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-utils";
import { getDb } from "@/lib/db";
import { getMatches } from "@/services/discover";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const db = getDb();
    const data = getMatches(db);
    return NextResponse.json(data, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}

