import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth-server";
import { getSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase-server";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  try {
    if (!isSupabaseConfigured()) {
      return NextResponse.json({ saved: false });
    }
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "请先登录账号。" }, { status: 401 });
    }

    const body = (await req.json()) as {
      track?: string;
      scenarioTitle?: string;
      durationSeconds?: number;
      turnsCount?: number;
      completionRate?: number;
      streakDays?: number;
    };

    const durationSec = Math.max(0, Math.round(body.durationSeconds || 0));
    const addedMin = Math.max(1, Math.round(durationSec / 60));

    const supabase = getSupabaseAdmin();
    await supabase.from("speak20_sessions").insert({
      user_id: user.id,
      track: body.track || user.preferred_track || "adult",
      scenario_title: (body.scenarioTitle || "日常口语练习").slice(0, 120),
      duration_seconds: durationSec,
      turns_count: Math.max(0, Math.round(body.turnsCount || 0)),
      completion_rate:
        typeof body.completionRate === "number"
          ? Math.max(0, Math.min(100, Math.round(body.completionRate)))
          : null,
    });

    await supabase
      .from("speak20_users")
      .update({
        preferred_track: body.track || user.preferred_track || "adult",
        total_sessions: (user.total_sessions || 0) + 1,
        total_minutes: (user.total_minutes || 0) + addedMin,
        streak_days: Math.max(user.streak_days || 0, body.streakDays || 1),
        last_active_at: new Date().toISOString(),
      })
      .eq("id", user.id);

    return NextResponse.json({ saved: true });
  } catch {
    return NextResponse.json({ saved: false }, { status: 500 });
  }
}
