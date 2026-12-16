import { NextResponse } from "next/server";
import { judgeLoad, judgeReady, runnerMode } from "@/lib/judge";

export const dynamic = "force-dynamic";

export async function GET() {
  const ready = await judgeReady();
  return NextResponse.json(
    {
      status: ready ? "ok" : "degraded",
      judge_ready: ready,
      languages: ready ? ["python", "cpp"] : [],
      runner: await runnerMode(),
      load: judgeLoad(),
    },
    { headers: { "cache-control": "no-store" } },
  );
}
