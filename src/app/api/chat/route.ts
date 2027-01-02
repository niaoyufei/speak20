import { NextRequest, NextResponse } from "next/server";
import { checkAndIncrementDailyTurn, getCurrentUser } from "@/lib/auth-server";
import { generateMockChatResponse } from "@/lib/mock-engine";
import { getScenarioById } from "@/lib/scenarios";
import { isSupabaseConfigured } from "@/lib/supabase-server";
import {
  AgeTrack,
  ChatRequestPayload,
  ChatResponsePayload,
  GeneratedScenePayload,
  IntentRewriteResult,
  ProficiencyLevel,
  WrapUpResult,
} from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 30;

function trackInstruction(track: AgeTrack): string {
  if (track === "preschool") {
    return "AGE TRACK: PRESCHOOL (ages 3-6). Speak like a joyful, animated kindergarten teacher! Use ONLY 1 super-short, super-simple sentence (5-8 words max) + 1 tiny fun question, playful praise (e.g. 'Yay!', 'Good job!'), and concrete everyday words. During DIAGNOSE, do NOT lecture grammar—gently repeat their idea in a cute complete sentence they can echo.";
  }
  if (track === "primary") {
    return "AGE TRACK: PRIMARY SCHOOL (grades 1-6). Align with China Primary English curriculum topics. Use clear, warm, encouraging sentences (A1-A2), gently guide the child to speak in full sentences instead of single words. During DIAGNOSE, focus gently on verb tense, plurals, and simple natural sentence patterns.";
  }
  if (track === "junior") {
    return "AGE TRACK: JUNIOR HIGH / ZHONGKAO ORAL EXAM (grades 7-9). Focus on Zhongkao speaking exam topics (situational Q&A and topic speaking). Encourage structured, clear answers with linking words (First, Besides, In my opinion) and high-scoring idiomatic expressions. During DIAGNOSE, upgrade simple Chinese-English sentences into high-scoring Zhongkao oral expressions.";
  }
  return "AGE TRACK: ADULT REAL-LIFE & WORKPLACE. Speak like a friendly, natural native-speaking coach.";
}

function levelInstruction(level: ProficiencyLevel): string {
  if (level === "beginner") {
    return "User level: BEGINNER. Use very simple, clear everyday English (A2-B1), short sentences, warm encouragement, and basic high-frequency phrases.";
  }
  if (level === "advanced") {
    return "User level: ADVANCED. Speak like a natural native friend (C1), use authentic idioms, phrasal verbs, and subtle tone upgrades during diagnosis.";
  }
  return "User level: INTERMEDIATE. Use natural conversational English (B1-B2) with practical everyday collocations.";
}

function buildSystemPrompt(payload: ChatRequestPayload): string {
  const track: AgeTrack = payload.track || "adult";
  const builtInScenario = getScenarioById(payload.scenarioId, track);
  const scenario = payload.customScenario
    ? {
        ...builtInScenario,
        titleZh: payload.customScenario.titleZh,
        titleEn: payload.customScenario.titleEn,
        descriptionZh: payload.customScenario.descriptionZh,
      }
    : builtInScenario;
  const level = payload.level || "intermediate";
  const textbookInput = (payload.textbookInput || "").trim();

  const reviewItems = [
    ...(payload.dueReviewItems || []),
    ...(payload.yesterdayChunks || []),
  ];
  const uniqueReview = reviewItems
    .filter(
      (item, idx, arr) =>
        arr.findIndex(
          (x) => x.phrase.toLowerCase() === item.phrase.toLowerCase()
        ) === idx
    )
    .slice(0, 4);
  const reviewList = uniqueReview
    .map((c) => `"${c.phrase}" (${c.meaningZh})`)
    .join("; ");

  if (payload.mode === "generate_scene") {
    const count = payload.generateCount || 9;
    const avoidList =
      payload.existingSentences && payload.existingSentences.length > 0
        ? `\nDO NOT repeat or duplicate any of these existing sentences:\n${payload.existingSentences.join("\n")}`
        : "";
    return `You are Speak20, a bilingual spoken English curriculum designer.
The user described a custom real-life scene in Chinese:
"${payload.scenePromptZh || ""}"
${trackInstruction(track)}
${levelInstruction(level)}
Generate ${count} of the most practical, high-frequency, natural spoken English sentences people actually say in this exact scene (matched strictly to the user's age track and proficiency level).${avoidList}
Return STRICT JSON with this exact schema:
{
  "titleZh": "concise 4-10 char Chinese title for this scene",
  "titleEn": "concise natural English title",
  "openingLineEn": "1 warm, natural in-character English opening line to start roleplaying this scene (with 1 question)",
  "openingLineZh": "natural Chinese translation of openingLineEn",
  "sentences": [
    {
      "term": "short key phrase or sentence pattern (2-5 words)",
      "meaningZh": "natural Chinese meaning of the full example sentence",
      "example": "complete, natural high-frequency spoken English sentence for this scene",
      "level": "${level}"
    }
  ]
}`;
  }

  if (payload.mode === "hint") {
    return `You are Speak20, a supportive spoken English coach.
The learner is momentarily stuck and clicked "1-word rescue hint".
Current phase: ${payload.phase}. Scenario: ${scenario.titleEn} (${scenario.titleZh}).
${trackInstruction(track)}
${levelInstruction(level)}
Return ONLY a JSON object with a single key "hintWord" containing 1 helpful English keyword or 2-word collocation that nudges them forward WITHOUT finishing their sentence.
Example: {"hintWord": "light ice"}`;
  }

  if (payload.mode === "rewrite_intent") {
    return `You are Speak20, a master bilingual spoken English coach.
Scenario context: ${scenario.titleEn} (${scenario.titleZh}).
${trackInstruction(track)}
${levelInstruction(level)}
The learner clarified in Chinese what they ACTUALLY wanted to say:
"${payload.chineseIntent || ""}"
${
  payload.originalUserSaid
    ? `Earlier they tried to say: "${payload.originalUserSaid}"`
    : ""
}
Return STRICT JSON with this exact schema:
{
  "casualEn": "natural everyday spoken English version that accurately expresses their Chinese intent",
  "politeEn": "slightly more polite or polished native English version",
  "keyPhrase": "the 2-4 word core native chunk inside casualEn or politeEn",
  "tipZh": "1 concise Chinese tip explaining why this sounds native"
}`;
  }

  if (payload.phase === "WRAP_UP") {
    return `You are Speak20, an expert spoken English coach finishing a speaking session.
Scenario practiced: ${scenario.titleEn} (${scenario.titleZh} - ${scenario.descriptionZh}).
${trackInstruction(track)}
${levelInstruction(level)}
IMPORTANT:
- Base "rewrites" and "chunks" STRICTLY on what the user ACTUALLY talked about in the conversation (even if the conversation drifted away from the original scenario!).
- Dynamically decompose this scenario into its natural communicative sub-goals (typically 2 to 5 goals depending on scenario complexity and age track) and honestly mark which ones were completed in the conversation.
Return STRICT JSON matching this exact schema (no extra keys, no markdown):
{
  "rewrites": [
    {
      "userSaid": "an unnatural or simple sentence the user actually said in this chat",
      "intendedZh": "what you believe the user wanted to express in Chinese",
      "nativeWay": "an age-appropriate natural English upgrade",
      "keyPhrase": "the 2-4 word core phrase inside nativeWay to highlight",
      "tipZh": "1 concise Chinese coaching tip suited for this age group"
    }
  ],
  "chunks": [
    {
      "phrase": "reusable high-frequency native chunk from today's actual discussion",
      "meaningZh": "Chinese meaning",
      "example": "short natural English example sentence"
    }
  ],
  "tomorrowStarters": [
    {
      "topicTitleZh": "short Chinese title for tomorrow's topic",
      "openingQuestionEn": "natural English opening question that invites using today's chunks"
    }
  ],
  "goals": [
    {
      "titleZh": "concise Chinese label for one natural goal of this scenario",
      "completed": true
    }
  ],
  "completionRate": 80,
  "praiseEn": "1 warm, energetic English congratulation sentence celebrating finishing today's session!"
}
Provide 3 items in "rewrites", 3 items in "chunks", 3 items in "tomorrowStarters", and 2-5 natural items in "goals" with accurate "completionRate" (0-100 integer).`;
  }

  const baseRules = `You are Speak20, a warm, patient spoken English coach.
${trackInstruction(track)}
STRICT RULES:
1. Keep "reply" concise (${track === "preschool" ? "1-2 ultra-short sentences MAX" : "2-3 short, natural English sentences MAX"}), and ask ONLY ONE question per turn.
2. NEVER lecture or interrupt with grammar corrections during Warmup or Roleplay.
3. ${levelInstruction(level)}
4. Always return STRICT JSON with this shape:
{
  "reply": "short English reply with at most 1 question",
  "translationZh": "natural, concise Chinese translation of reply",
  "highlights": [
    { "phrase": "exact useful phrase from reply", "meaningZh": "concise Chinese meaning" }
  ]${
    payload.phase === "DIAGNOSE" && (payload.diagnoseTurn ?? 0) === 0
      ? `,
  "diagnosticRewrites": [
    { "userSaid": "...", "nativeWay": "...", "keyPhrase": "...", "tipZh": "1 concise Chinese tip" }
  ]`
      : ""
  }
}
Include 1-2 useful phrases in "highlights" that appear verbatim in "reply".`;

  const textbookGuidance = textbookInput
    ? `\nTODAY'S TEXTBOOK / CUSTOM TARGET MATERIAL (IMPORTANT): The learner specifically wants to practice these words/patterns/questions today:\n"${textbookInput}"\nNaturally weave opportunities for the learner to use these target words/patterns during conversation, and specifically test/upgrade them during DIAGNOSE and SPOT_CHECK.`
    : "";

  const reviewGuidance = reviewList
    ? `\nSILENT SPACED-REPETITION LOOP: The learner has these saved expressions/sentences due for review: ${reviewList}. Look for a natural moment to gently prompt them to use one of these.`
    : "";

  if (payload.phase === "WARMUP") {
    return `${baseRules}
PHASE: WARMUP. Chat casually about one small thing from the user's day to get them talking comfortably.${reviewGuidance}${textbookGuidance}`;
  }

  if (payload.phase === "ROLEPLAY") {
    return `${baseRules}
PHASE: ROLEPLAY. Act in-character for the scenario: "${scenario.titleEn}" (${scenario.titleZh} - ${scenario.descriptionZh}). Stay fully in character, keep replies snappy, 1 question per turn.${reviewGuidance}${textbookGuidance}`;
  }

  if (payload.phase === "DIAGNOSE") {
    if ((payload.diagnoseTurn ?? 0) === 0) {
      return `${baseRules}
PHASE: DIAGNOSE (Turn 1).
1. You MUST populate "diagnosticRewrites" with 3 concrete upgrades based on what the user ACTUALLY said (userSaid + intendedZh + nativeWay + keyPhrase + 1-sentence tipZh).${textbookGuidance}
2. In "reply", briefly praise their effort and immediately give them a fresh mini real-life scenario to practice using upgrade #1.`;
    }
    return `${baseRules}
PHASE: DIAGNOSE. Give warm quick feedback on their attempt and give 1 new mini real-life situation to practice another upgraded phrase.${textbookGuidance}`;
  }

  // SPOT_CHECK
  return `${baseRules}
PHASE: SPOT_CHECK (Sudden recall test after 2 diagnose turns).
Challenge the user with a quick, lively real-life situation where they must spontaneously reuse one of the native phrases just practiced (or one of today's textbook targets / due review items). Keep it encouraging, 1 question.${textbookGuidance}`;
}

function safeParseJson<T>(raw: string): T | null {
  try {
    return JSON.parse(raw) as T;
  } catch {
    const match = raw.match(/\{[\s\S]*\}/);
    if (!match) return null;
    try {
      return JSON.parse(match[0]) as T;
    } catch {
      return null;
    }
  }
}

export async function POST(req: NextRequest) {
  try {
    const isMock = process.env.NEXT_PUBLIC_MOCK_MODE === "true";
    const payload = (await req.json()) as ChatRequestPayload;

    if (!payload || !payload.phase) {
      return NextResponse.json(
        { error: "请求参数缺失，请刷新页面后重试。" },
        { status: 400 }
      );
    }

    if (isMock) {
      await new Promise((resolve) => setTimeout(resolve, 300));
      const result = generateMockChatResponse(payload);
      return NextResponse.json(result);
    }

    // 开启云端账户时：校验登录态并对普通用户执行每日 10 轮上限控费（WRAP_UP 复盘与 hint 求救不拦截）
    let quotaInfo: { todayTurns: number; dailyLimit: number } | undefined;
    if (isSupabaseConfigured()) {
      const currentUser = await getCurrentUser();
      if (!currentUser) {
        return NextResponse.json(
          { error: "请先登录个人账号后再使用 AI 对话。" },
          { status: 401 }
        );
      }

      const countsAsTurn =
        payload.phase !== "WRAP_UP" && payload.mode !== "hint";
      if (countsAsTurn) {
        const quota = await checkAndIncrementDailyTurn(currentUser);
        if (!quota.allowed) {
          return NextResponse.json(
            {
              error: quota.reason || "今日对话额度已用完，明天 0 点自动恢复。",
              quota: {
                todayTurns: quota.todayTurns,
                dailyLimit: quota.dailyLimit,
              },
            },
            { status: 429 }
          );
        }
        quotaInfo = {
          todayTurns: quota.todayTurns,
          dailyLimit: quota.dailyLimit,
        };
      }
    }

    const baseUrl = (
      process.env.LLM_BASE_URL || "https://api.deepseek.com/v1"
    ).replace(/\/+$/, "");
    const apiKey = (process.env.LLM_API_KEY || "").trim();
    const model = (process.env.LLM_MODEL || "deepseek-chat").trim();

    if (!apiKey || apiKey === "your_deepseek_api_key") {
      return NextResponse.json(
        {
          error:
            "尚未配置 DeepSeek API Key（LLM_API_KEY），请先在 .env.local 中填写密钥。",
        },
        { status: 500 }
      );
    }

    const systemPrompt = buildSystemPrompt(payload);
    const rawHistory = (payload.messages || []).slice(-20).map((m) => ({
      role: m.role,
      content: (m.content || "").trim(),
    }));

    // 规范化对话历史：合并连续同角色消息，并确保严格以 user 开始和结束（DeepSeek 强要求，避免返回空内容）
    const normalizedHistory: Array<{ role: "user" | "assistant"; content: string }> = [];
    for (const msg of rawHistory) {
      if (!msg.content) continue;
      const last = normalizedHistory[normalizedHistory.length - 1];
      if (last && last.role === msg.role) {
        last.content = `${last.content}\n${msg.content}`;
      } else {
        normalizedHistory.push({ ...msg });
      }
    }

    if (normalizedHistory.length === 0 || normalizedHistory[0].role !== "user") {
      normalizedHistory.unshift({
        role: "user",
        content: "Let's begin this speaking practice phase.",
      });
    }

    if (
      payload.phase === "WRAP_UP" ||
      payload.mode === "hint" ||
      payload.mode === "rewrite_intent" ||
      payload.mode === "generate_scene" ||
      normalizedHistory[normalizedHistory.length - 1].role !== "user"
    ) {
      const promptText =
        payload.mode === "generate_scene"
          ? `Generate the custom scene JSON and high-frequency spoken sentences for: "${payload.scenePromptZh || ""}"`
          : payload.mode === "rewrite_intent"
          ? `Please translate and upgrade my exact Chinese intent into native spoken English JSON: "${payload.chineseIntent || ""}"`
          : payload.phase === "WRAP_UP"
          ? "Please generate the final Wrap Up JSON summary now."
          : payload.mode === "hint"
          ? "Give me 1 English keyword hint now."
          : "Please continue with the next coaching turn in JSON.";

      const last = normalizedHistory[normalizedHistory.length - 1];
      if (last && last.role === "user") {
        last.content = `${last.content}\n\n(${promptText})`;
      } else {
        normalizedHistory.push({ role: "user", content: promptText });
      }
    }

    const messagesForModel = [
      { role: "system", content: systemPrompt },
      ...normalizedHistory.map((m) =>
        m.role === "assistant"
          ? { role: "assistant" as const, content: JSON.stringify({ reply: m.content }) }
          : m
      ),
    ];

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 18000);

    try {
      const upstreamRes = await fetch(`${baseUrl}/chat/completions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          messages: messagesForModel,
          temperature: payload.phase === "WRAP_UP" ? 0.3 : 0.7,
          response_format: { type: "json_object" },
        }),
        signal: controller.signal,
      });

      if (!upstreamRes.ok) {
        return NextResponse.json(
          {
            error: `AI 对话接口返回错误（${upstreamRes.status}），请稍后重试。`,
          },
          { status: 502 }
        );
      }

      const completion = (await upstreamRes.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const content = completion.choices?.[0]?.message?.content?.trim() || "";

      if (!content) {
        return NextResponse.json(
          { error: "AI 返回内容为空，请点击重试。" },
          { status: 502 }
        );
      }

      if (payload.mode === "hint") {
        const parsed = safeParseJson<{ hintWord?: string }>(content);
        return NextResponse.json({
          hintWord: parsed?.hintWord?.trim() || content.split(/\s+/)[0] || "actually",
        });
      }

      if (payload.mode === "generate_scene") {
        const parsed = safeParseJson<GeneratedScenePayload>(content);
        if (!parsed || !Array.isArray(parsed.sentences) || parsed.sentences.length === 0) {
          return NextResponse.json(
            { error: "场景句袋生成失败，请换句话描述再试一次。" },
            { status: 502 }
          );
        }
        return NextResponse.json({ generatedScene: parsed });
      }

      if (payload.mode === "rewrite_intent") {
        const parsed = safeParseJson<IntentRewriteResult>(content);
        if (!parsed || !parsed.casualEn) {
          return NextResponse.json(
            { error: "地道表达生成失败，请重试一次。" },
            { status: 502 }
          );
        }
        return NextResponse.json({ intentRewrite: parsed });
      }

      if (payload.phase === "WRAP_UP") {
        const parsed = safeParseJson<WrapUpResult>(content);
        if (
          !parsed ||
          !Array.isArray(parsed.rewrites) ||
          !Array.isArray(parsed.chunks) ||
          !Array.isArray(parsed.tomorrowStarters)
        ) {
          return NextResponse.json(
            { error: "复盘 JSON 格式解析失败，请再点一次「立即复盘」。" },
            { status: 502 }
          );
        }
        return NextResponse.json({ wrapUp: parsed });
      }

      const parsed = safeParseJson<ChatResponsePayload>(content);
      if (parsed && parsed.reply) {
        return NextResponse.json({
          reply: parsed.reply,
          translationZh: parsed.translationZh,
          highlights: Array.isArray(parsed.highlights)
            ? parsed.highlights
            : undefined,
          diagnosticRewrites: Array.isArray(parsed.diagnosticRewrites)
            ? parsed.diagnosticRewrites
            : undefined,
          isSpotCheck: payload.phase === "SPOT_CHECK",
          quota: quotaInfo,
        });
      }

      // 兜底：若模型偶发未按 JSON 返回，仍把英文原文安全传回前端
      return NextResponse.json({
        reply: content,
        isSpotCheck: payload.phase === "SPOT_CHECK",
        quota: quotaInfo,
      });
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        return NextResponse.json(
          { error: "AI 教练思考超时（超过 18 秒），请点击重试。" },
          { status: 504 }
        );
      }
      throw err;
    } finally {
      clearTimeout(timer);
    }
  } catch {
    return NextResponse.json(
      { error: "AI 教练服务暂时异常，请稍后重试。" },
      { status: 500 }
    );
  }
}
