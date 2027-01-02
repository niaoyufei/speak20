import { NextResponse } from "next/server";
import { getBeijingDateString, getCurrentUser } from "@/lib/auth-server";
import { getSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase-server";

export const runtime = "nodejs";

export async function GET() {
  try {
    if (!isSupabaseConfigured()) {
      return NextResponse.json(
        { error: "云端数据库尚未配置。" },
        { status: 503 }
      );
    }

    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json({ error: "请先登录管理员账号。" }, { status: 401 });
    }

    if (currentUser.role !== "admin") {
      return NextResponse.json(
        { error: "无权访问：仅限管理员（niaoyufei）查看后台。" },
        { status: 403 }
      );
    }

    const supabase = getSupabaseAdmin();
    const today = getBeijingDateString();

    const [{ data: users }, { data: todayUsages }] = await Promise.all([
      supabase
        .from("speak20_users")
        .select(
          "id, username, display_name, role, daily_limit, is_active, preferred_track, streak_days, total_sessions, total_minutes, total_turns, last_active_at, created_at"
        )
        .order("created_at", { ascending: false }),
      supabase
        .from("speak20_daily_usage")
        .select("user_id, turns_used")
        .eq("usage_date", today),
    ]);

    const todayMap = new Map<string, number>();
    for (const row of todayUsages || []) {
      todayMap.set(row.user_id, row.turns_used || 0);
    }

    const enrichedUsers = (users || []).map((u) => ({
      ...u,
      today_turns: todayMap.get(u.id) || 0,
    }));

    const totalUsers = enrichedUsers.length;
    const todayActiveUsers = enrichedUsers.filter(
      (u) => u.today_turns > 0
    ).length;
    const todayTotalTurns = enrichedUsers.reduce(
      (sum, u) => sum + u.today_turns,
      0
    );
    const totalMinutes = enrichedUsers.reduce(
      (sum, u) => sum + (u.total_minutes || 0),
      0
    );
    const totalTurns = enrichedUsers.reduce(
      (sum, u) => sum + (u.total_turns || 0),
      0
    );

    return NextResponse.json({
      date: today,
      summary: {
        totalUsers,
        todayActiveUsers,
        todayTotalTurns,
        totalMinutes,
        totalTurns,
      },
      users: enrichedUsers,
    });
  } catch {
    return NextResponse.json(
      { error: "读取后台统计失败，请稍后重试。" },
      { status: 500 }
    );
  }
}
