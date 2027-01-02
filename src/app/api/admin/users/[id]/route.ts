import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth-server";
import { getSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase-server";

export const runtime = "nodejs";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    if (!isSupabaseConfigured()) {
      return NextResponse.json({ error: "数据库未配置。" }, { status: 503 });
    }

    const currentUser = await getCurrentUser();
    if (!currentUser || currentUser.role !== "admin") {
      return NextResponse.json({ error: "仅管理员可操作。" }, { status: 403 });
    }

    const { id } = await context.params;
    const body = (await req.json()) as {
      is_active?: boolean;
      daily_limit?: number;
    };

    const updates: Record<string, unknown> = {};
    if (typeof body.is_active === "boolean") {
      if (id === currentUser.id && !body.is_active) {
        return NextResponse.json(
          { error: "不能停用管理员自己的账号。" },
          { status: 400 }
        );
      }
      updates.is_active = body.is_active;
    }

    if (typeof body.daily_limit === "number" && Number.isFinite(body.daily_limit)) {
      updates.daily_limit = Math.max(1, Math.min(999, Math.round(body.daily_limit)));
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ error: "没有需要更新的字段。" }, { status: 400 });
    }

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("speak20_users")
      .update(updates)
      .eq("id", id)
      .select("id, username, is_active, daily_limit")
      .single();

    if (error || !data) {
      return NextResponse.json({ error: "更新失败，请重试。" }, { status: 500 });
    }

    return NextResponse.json({ user: data });
  } catch {
    return NextResponse.json({ error: "操作失败，请稍后重试。" }, { status: 500 });
  }
}
