import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth-server";
import { getSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase-server";
import { LibraryChunk } from "@/lib/types";

export const runtime = "nodejs";

export async function GET() {
  try {
    if (!isSupabaseConfigured()) {
      return NextResponse.json({ items: [] });
    }
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "未登录" }, { status: 401 });
    }

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("speak20_library")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(200);

    if (error || !data) {
      return NextResponse.json({ items: [] });
    }

    const items: LibraryChunk[] = data.map((row) => ({
      id: row.id,
      kind: row.kind === "sentence" ? "sentence" : "chunk",
      phrase: row.phrase,
      meaningZh: row.meaning_zh || "",
      example: row.example || "",
      reviewFrequency: row.review_frequency || "medium",
      masteredCount: row.mastered_count || 0,
      lastReviewedAt: row.last_reviewed_at || undefined,
      createdAt: row.created_at,
    }));

    return NextResponse.json({ items });
  } catch {
    return NextResponse.json({ items: [] });
  }
}

export async function POST(req: NextRequest) {
  try {
    if (!isSupabaseConfigured()) {
      return NextResponse.json({ synced: false });
    }
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "未登录" }, { status: 401 });
    }

    const body = (await req.json()) as { items?: LibraryChunk[] };
    const items = Array.isArray(body.items) ? body.items.slice(0, 150) : [];
    if (items.length === 0) {
      return NextResponse.json({ synced: true, count: 0 });
    }

    const rows = items
      .filter((item) => item.phrase && item.phrase.trim())
      .map((item) => ({
        user_id: user.id,
        kind: item.kind === "sentence" ? "sentence" : "chunk",
        phrase: item.phrase.trim().slice(0, 500),
        meaning_zh: (item.meaningZh || "").slice(0, 500),
        example: (item.example || "").slice(0, 500),
        review_frequency: item.reviewFrequency || "medium",
        mastered_count: item.masteredCount || 0,
      }));

    const supabase = getSupabaseAdmin();
    await supabase
      .from("speak20_library")
      .upsert(rows, { onConflict: "user_id,phrase" });

    return NextResponse.json({ synced: true, count: rows.length });
  } catch {
    return NextResponse.json({ synced: false }, { status: 500 });
  }
}
