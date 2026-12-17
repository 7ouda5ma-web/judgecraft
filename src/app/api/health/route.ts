import { NextResponse } from "next/server";
import { availableLanguages, judgeLoad, judgeReady, runnerMode } from "@/lib/judge";

export const dynamic = "force-dynamic";

export async function GET() {
  const ready = await judgeReady();
  const languages = await availableLanguages();
  return NextResponse.json(
    {
      status: ready ? "ok" : "degraded",
      judge_ready: ready,
      languages,
      runner: await runnerMode(),
      load: judgeLoad(),
    },
    { headers: { "cache-control": "no-store" } },
  );
}
