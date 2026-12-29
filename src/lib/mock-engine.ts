import { getScenarioById } from "./scenarios";
import {
  ChatRequestPayload,
  ChatResponsePayload,
  RewriteItem,
  SessionPhase,
  WrapUpResult,
} from "./types";

const MOCK_WARMUP_REPLIES = [
  {
    en: "That sounds like a nice start to your day! Was there any small moment that made you smile?",
    zh: "听起来今天开局挺不错的！有没有哪个小瞬间让你觉得挺开心的？",
    highlights: [{ phrase: "a nice start", meaningZh: "不错的开端" }],
  },
  {
    en: "Haha, I totally get that feeling. What's the main thing you're looking forward to tonight?",
    zh: "哈哈，我完全懂那种感觉。今晚你最期待做什么呢？",
    highlights: [
      { phrase: "totally get that", meaningZh: "完全懂、太有共鸣了" },
      { phrase: "looking forward to", meaningZh: "期待……" },
    ],
  },
  {
    en: "Nice, you're warming up super smoothly! Ready to jump into today's real-life roleplay?",
    zh: "很棒，你热身进入状态超快！准备好切入今天的真实场景实战了吗？",
    highlights: [{ phrase: "jump into", meaningZh: "直接切入/开始" }],
  },
];

const MOCK_DIAGNOSE_REWRITES: RewriteItem[] = [
  {
    userSaid: "I want an iced latte with less ice, please.",
    nativeWay: "Could I get an iced latte with light ice?",
    keyPhrase: "light ice",
    tipZh: "点单用 Could I get... + light ice 比 I want + less ice 更柔和地道。",
  },
  {
    userSaid: "I have one small problem waiting for the API data.",
    nativeWay: "I'm slightly blocked waiting on the API data.",
    keyPhrase: "slightly blocked waiting on",
    tipZh: "职场汇报卡点常用 blocked / waiting on，简洁专业。",
  },
  {
    userSaid: "Can I change to another quiet room?",
    nativeWay: "Would it be possible to switch to a quieter room?",
    keyPhrase: "switch to a quieter room",
    tipZh: "礼貌提换房/改期需求时，用 Would it be possible to switch... 成功率更高。",
  },
];

const MOCK_WRAPUP_BASE: WrapUpResult = {
  rewrites: MOCK_DIAGNOSE_REWRITES,
  chunks: [
    {
      phrase: "Could I get ... with light ice?",
      meaningZh: "我可以点一杯……少冰吗？",
      example: "Could I get an oat milk latte with light ice?",
    },
    {
      phrase: "Would it be possible to switch ...?",
      meaningZh: "请问方便更换一下……吗？",
      example: "Would it be possible to switch to a quieter table?",
    },
    {
      phrase: "slightly blocked waiting on ...",
      meaningZh: "在等……进度，目前有一点卡住",
      example: "I'm slightly blocked waiting on feedback from design.",
    },
  ],
  tomorrowStarters: [
    {
      topicTitleZh: "点一杯完全按你口味定制的饮品",
      openingQuestionEn:
        "Imagine you're at your favorite café right now—how would you order a custom drink with light ice?",
    },
    {
      topicTitleZh: "礼貌协商更换座位或房间",
      openingQuestionEn:
        "You just sat down at a noisy restaurant table—how would you politely ask to switch to a quieter spot?",
    },
    {
      topicTitleZh: "30 秒同步你的工作/学习小卡点",
      openingQuestionEn:
        "Quick check-in: is there anything you're slightly blocked waiting on this week?",
    },
  ],
};

export function generateMockSttText(
  phase: SessionPhase,
  scenarioId: string | undefined,
  turnIndex: number
): string {
  const scenario = getScenarioById(scenarioId);

  if (phase === "WARMUP") {
    const samples = [
      "Today was pretty busy, but I had a really good coffee in the morning.",
      "I plan to relax a bit tonight and maybe watch a short show.",
      "Yes, I'm feeling warmed up and ready for the roleplay!",
    ];
    return samples[turnIndex % samples.length];
  }

  if (phase === "ROLEPLAY") {
    return scenario.mockUserSamples[turnIndex % scenario.mockUserSamples.length];
  }

  if (phase === "DIAGNOSE") {
    const samples = [
      "Could I get a cold brew with light ice and oat milk?",
      "Would it be possible to switch to a quieter table by the window?",
    ];
    return samples[turnIndex % samples.length];
  }

  if (phase === "SPOT_CHECK") {
    return "Hi! Would it be possible to switch to a quieter room? I'm slightly blocked on some work calls.";
  }

  return "Thanks for the practice today, that was super helpful!";
}

export function generateMockChatResponse(
  payload: ChatRequestPayload
): ChatResponsePayload {
  const {
    phase,
    scenarioId,
    mode,
    messages,
    yesterdayChunks,
    diagnoseTurn = 0,
  } = payload;
  const scenario = getScenarioById(scenarioId);
  const userTurns = messages.filter((m) => m.role === "user").length;

  // 卡壳求救：严格只返回 1 个英文关键词，不推进对话
  if (mode === "hint") {
    const fallbackHints = ["actually", "basically", "instead", "prefer"];
    const pool = phase === "ROLEPLAY" ? scenario.mockHints : fallbackHints;
    const hintWord = pool[userTurns % pool.length];
    return { hintWord };
  }

  if (mode === "generate_scene") {
    const prompt = (payload.scenePromptZh || "日常聊天").slice(0, 12);
    const lvl = payload.level || "intermediate";
    return {
      generatedScene: {
        titleZh: prompt,
        titleEn: "Custom Everyday Scene",
        openingLineEn: "Hey! Dinner is almost ready—what looks tastiest to you tonight?",
        openingLineZh: "嘿！晚饭马上就好啦——今晚哪道菜看起来最香？",
        sentences: [
          { term: "dig in", meaningZh: "快开动吃吧！", example: "Everything is ready—let's dig in!", level: lvl },
          { term: "try a bite", meaningZh: "尝一口试试", example: "Just try a tiny bite of the broccoli!", level: lvl },
          { term: "pass the ...", meaningZh: "把……递给我一下", example: "Could you pass me the napkins, please?", level: lvl },
          { term: "picky eater", meaningZh: "挑食的小朋友", example: "Let's not be a picky eater tonight.", level: lvl },
          { term: "I'm stuffed", meaningZh: "我吃得超级饱", example: "That was delicious—I'm totally stuffed!", level: lvl },
          { term: "seconds", meaningZh: "再来一碗/第二份", example: "Can I have seconds of the soup?", level: lvl },
          { term: "clear the table", meaningZh: "一起收拾餐桌", example: "Let's help clear the table after dinner.", level: lvl },
          { term: "wash your hands", meaningZh: "饭前先洗手", example: "Don't forget to wash your hands before eating!", level: lvl },
        ],
      },
    };
  }

  if (mode === "rewrite_intent") {
    return {
      intentRewrite: {
        casualEn: "Could we go with something a bit more relaxed instead?",
        politeEn: "Would it be possible to try a slightly looser fit?",
        keyPhrase: "a slightly looser fit",
        tipZh: "根据你补充的中文原意，这样说更贴合母语者的自然语气。",
      },
    };
  }

  // 阶段四：Wrap Up 返回严格 JSON 结构
  if (phase === "WRAP_UP") {
    return {
      wrapUp: {
        ...MOCK_WRAPUP_BASE,
        rewrites: MOCK_DIAGNOSE_REWRITES,
        goals: [
          { titleZh: "自然开启对话并说明需求", completed: true },
          { titleZh: "沟通具体细节或偏好", completed: true },
          { titleZh: "礼貌确认并收尾", completed: true },
        ],
        completionRate: 100,
        praiseEn: "Awesome job today! You spoke clearly and finished the whole mission!",
      },
    };
  }

  // 阶段三（突击抽查）：由状态机在 2 轮诊断交互后自动注入
  if (phase === "SPOT_CHECK") {
    if (diagnoseTurn <= 2) {
      return {
        isSpotCheck: true,
        reply:
          "Spot-Check time! Imagine you're checking into a noisy Airbnb right now. How do you politely ask to switch rooms using the native phrase we just practiced?",
        translationZh:
          "突击抽查时间！想象你刚入住一间很吵的民宿，怎么用刚练过的地道表达礼貌要求换房？",
        highlights: [
          { phrase: "switch rooms", meaningZh: "换房间" },
        ],
      };
    }
    return {
      isSpotCheck: true,
      reply:
        "Nailed it! That sounded super natural and confident. Ready to wrap up and generate your pocket review card?",
      translationZh:
        "太地道了！听起来既自然又自信。准备好结束复盘、生成今天的口袋错题卡了吗？",
      highlights: [{ phrase: "Nailed it!", meaningZh: "搞定！说得太棒了！" }],
    };
  }

  // 阶段三：停顿诊断
  if (phase === "DIAGNOSE") {
    if (diagnoseTurn === 0) {
      return {
        diagnosticRewrites: MOCK_DIAGNOSE_REWRITES,
        reply:
          "Great job speaking! I spotted 3 places we can upgrade to sound way more native (check the card above). Let's test #1 in a new scene: you're at a smoothie bar—how do you order a mango smoothie with less ice?",
        translationZh:
          "开口练得很棒！我挑出 3 处可以升级成母语说法的地方（看上方卡片）。先拿第 1 个词块练新场景：你在果昔店，怎么点一杯少冰芒果果昔？",
        highlights: [
          { phrase: "smoothie bar", meaningZh: "果昔店" },
        ],
      };
    }
    if (diagnoseTurn === 1) {
      return {
        reply:
          "Awesome, 'light ice' sounded effortless! Now let's try scene #2: you're at a restaurant next to a loud speaker—how do you ask the server to move to a quieter table?",
        translationZh:
          "太棒了，light ice 说得毫不费力！再来第 2 个场景：你在餐厅正好坐在很吵的音响旁边，怎么请服务员换一张安静点的桌子？",
        highlights: [{ phrase: "effortless", meaningZh: "毫不费力的、自然流畅的" }],
      };
    }
    return {
      reply:
        "Smooth! You're picking these chunks up fast. Let's do one quick check next!",
      translationZh: "超流畅！你吸收这些词块真快，接下来做一个小抽查！",
      highlights: [{ phrase: "picking ... up", meaningZh: "快速学会/掌握" }],
    };
  }

  // 阶段二：真实场景实战
  if (phase === "ROLEPLAY") {
    if (userTurns === 0) {
      return {
        reply: scenario.openingLineEn,
        translationZh: scenario.openingLineZh,
      };
    }
    const idx = (userTurns - 1) % scenario.mockCoachReplies.length;
    const picked = scenario.mockCoachReplies[idx];
    return {
      reply: picked.en,
      translationZh: picked.zh,
      highlights: picked.highlights,
    };
  }

  // 阶段一：破冰热身（若携带昨日词块，温和引导抽查）
  if (yesterdayChunks && yesterdayChunks.length > 0 && userTurns === 1) {
    const chunk = yesterdayChunks[0];
    return {
      reply: `Love that! By the way, remember "${chunk.phrase}" from yesterday? Can you slip it into your next sentence about today?`,
      translationZh: `听起来真不错！顺便考考你，还记得昨天学过的 “${chunk.phrase}” 吗？下一句聊聊今天时能不能顺手用上它？`,
      highlights: [
        {
          phrase: chunk.phrase,
          meaningZh: chunk.meaningZh,
          example: chunk.example,
        },
      ],
    };
  }

  const warmupIdx = Math.max(0, userTurns - 1) % MOCK_WARMUP_REPLIES.length;
  const picked = MOCK_WARMUP_REPLIES[warmupIdx];
  return {
    reply: picked.en,
    translationZh: picked.zh,
    highlights: picked.highlights,
  };
}
