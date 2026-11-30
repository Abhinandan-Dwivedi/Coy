import { NextResponse } from "next/server";
import { DiscoverError } from "@/services/discover";

export function handleApiError(error: unknown): NextResponse {
  if (error instanceof DiscoverError) {
    return NextResponse.json(
      { error: error.message, code: error.code },
      { status: error.statusCode }
    );
  }

  console.error("[Discover API Error]", error);
  return NextResponse.json(
    { error: "Internal server error", code: "INTERNAL_ERROR" },
    { status: 500 }
  );
}

