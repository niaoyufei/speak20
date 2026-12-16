import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { code?: string };
    const inputCode = (body?.code ?? "").trim();

    if (!inputCode) {
      return NextResponse.json(
        { verified: false, error: "请输入朋友暗号。" },
        { status: 400 }
      );
    }

    const expectedCode = (process.env.APP_ACCESS_CODE || "speak20").trim();
    const verified = inputCode.toLowerCase() === expectedCode.toLowerCase();

    if (!verified) {
      return NextResponse.json(
        { verified: false, error: "暗号不正确，请向分享链接的朋友确认后再试。" },
        { status: 401 }
      );
    }

    return NextResponse.json({ verified: true, code: inputCode });
  } catch {
    return NextResponse.json(
      { verified: false, error: "验证服务暂时异常，请稍后重试。" },
      { status: 500 }
    );
  }
}
