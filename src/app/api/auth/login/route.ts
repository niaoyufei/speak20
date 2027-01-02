import { NextRequest, NextResponse } from "next/server";
import {
  getBeijingDateString,
  setSessionCookie,
  verifyPassword,
} from "@/lib/auth-server";
import { getSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase-server";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  try {
    if (!isSupabaseConfigured()) {
      return NextResponse.json(
        { error: "云端账号数据库尚未配置，请联系管理员。" },
        { status: 503 }
      );
    }

    const body = (await req.json()) as {
      username?: string;
      password?: string;
    };

    const username = (body.username || "").trim().toLowerCase();
    const password = (body.password || "").trim();

    if (!username || !password) {
      return NextResponse.json(
        { error: "请输入用户名和密码。" },
        { status: 400 }
      );
    }

    const supabase = getSupabaseAdmin();
    const { data: user } = await supabase
      .from("speak20_users")
      .select("*")
      .eq("username", username)
      .maybeSingle();

    if (!user || !verifyPassword(password, user.password_hash)) {
      return NextResponse.json(
        { error: "用户名或密码不正确。" },
        { status: 401 }
      );
    }

    if (!user.is_active) {
      return NextResponse.json(
        { error: "该账号已被管理员暂停使用，请联系管理员。" },
        { status: 403 }
      );
    }

    await supabase
      .from("speak20_users")
      .update({ last_active_at: new Date().toISOString() })
      .eq("id", user.id);

    const today = getBeijingDateString();
    const { data: usage } = await supabase
      .from("speak20_daily_usage")
      .select("turns_used")
      .eq("user_id", user.id)
      .eq("usage_date", today)
      .maybeSingle();

    await setSessionCookie(user.id);

    return NextResponse.json({
      user: {
        id: user.id,
        username: user.username,
        display_name: user.display_name,
        role: user.role,
        daily_limit: user.daily_limit,
        is_active: user.is_active,
        preferred_track: user.preferred_track,
        streak_days: user.streak_days,
        total_sessions: user.total_sessions,
        total_minutes: user.total_minutes,
        total_turns: user.total_turns,
        today_turns: usage?.turns_used ?? 0,
      },
    });
  } catch {
    return NextResponse.json(
      { error: "登录服务暂时异常，请稍后重试。" },
      { status: 500 }
    );
  }
}
