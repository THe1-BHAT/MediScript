import { NextResponse } from "next/server";
import { listClarificationFlags } from "@/lib/ai/clarification-store";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const rawStatus = searchParams.get("status");
  const status =
    rawStatus === "resolved" || rawStatus === "all" ? rawStatus : "open";

  return NextResponse.json({
    items: listClarificationFlags(status),
  });
}
