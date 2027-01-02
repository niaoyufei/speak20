import { NextRequest, NextResponse } from "next/server";
import { hashPassword, setSessionCookie } from "@/lib/auth-server";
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
      displayName?: string;
      password?: string;
      inviteCode?: string;
    };

    const rawUsername = (body.username || "").trim().toLowerCase();
    const displayName = (body.displayName || rawUsername).trim();
    const password = (body.password || "").trim();
    const inviteCode = (body.inviteCode || "").trim();

    if (!/^[a-z0-9_\u4e00-\u9fa5]{2,24}$/i.test(rawUsername)) {
      return NextResponse.json(
        { error: "用户名需为 2~24 位字母、数字、下划线或中文。" },
        { status: 400 }
      );
    }

    if (password.length < 4) {
      return NextResponse.json(
        { error: "密码至少需要 4 位字符。" },
        { status: 400 }
      );
    }

    const expectedInvite = (process.env.APP_ACCESS_CODE || "speak20").trim();
    if (inviteCode.toLowerCase() !== expectedInvite.toLowerCase()) {
      return NextResponse.json(
        { error: "邀请暗号不正确，请向管理员确认后再注册。" },
        { status: 401 }
      );
    }

    const supabase = getSupabaseAdmin();
    const { data: existing } = await supabase
      .from("speak20_users")
      .select("id")
      .eq("username", rawUsername)
      .maybeSingle();

    if (existing) {
      return NextResponse.json(
        { error: "这个用户名已被注册，请换一个或直接登录。" },
        { status: 409 }
      );
    }

    const adminUsername = (process.env.ADMIN_USERNAME || "niaoyufei")
      .trim()
      .toLowerCase();
    const defaultDailyLimit = Math.max(
      1,
      Number(process.env.DEFAULT_DAILY_LIMIT || 10)
    );
    const isAdmin = rawUsername === adminUsername;

    const { data: created, error } = await supabase
      .from("speak20_users")
      .insert({
        username: rawUsername,
        display_name: displayName || rawUsername,
        password_hash: hashPassword(password),
        role: isAdmin ? "admin" : "user",
        daily_limit: isAdmin ? 999 : defaultDailyLimit,
        is_active: true,
        last_active_at: new Date().toISOString(),
      })
      .select(
        "id, username, display_name, role, daily_limit, is_active, preferred_track, streak_days, total_sessions, total_minutes, total_turns"
      )
      .single();

    if (error || !created) {
      return NextResponse.json(
        { error: "注册失败，请稍后重试。" },
        { status: 500 }
      );
    }

    await setSessionCookie(created.id);
    return NextResponse.json({
      user: { ...created, today_turns: 0 },
    });
  } catch {
    return NextResponse.json(
      { error: "注册服务暂时异常，请稍后重试。" },
      { status: 500 }
    );
  }
}
