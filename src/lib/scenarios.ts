import { AgeTrack, Scenario } from "./types";
import { JUNIOR_SCENARIOS, PRESCHOOL_SCENARIOS, PRIMARY_SCENARIOS } from "./scenarios-k12";
import { SCENARIO_VOCAB } from "./vocab-pools";

interface RawScenario extends Omit<Scenario, "vocab"> {}

const RAW_SCENARIOS: RawScenario[] = [
  {
    id: "cafe-restaurant",
    number: 1,
    titleZh: "咖啡店/餐厅点餐",
    titleEn: "Ordering at a Café / Restaurant",
    descriptionZh: "自定义口味、忌口与结账",
    category: "生活",
    openingLineEn:
      "Hey there! Welcome in. What can I get started for you today?",
    openingLineZh: "你好呀，欢迎光临！今天想先点点什么？",
    mockHints: ["oat milk", "light ice", "check please", "allergic"],
    mockUserSamples: [
      "I want an iced latte with less ice and oat milk, please.",
      "Actually, do you have anything without nuts? I can't eat nuts.",
      "Everything was great. Can I get the bill and pay by card?",
    ],
    mockCoachReplies: [
      {
        en: "Sure thing, one iced oat latte with light ice! Would you like to add any pastry or sandwich with that?",
        zh: "没问题，一杯少冰燕麦冰拿铁！需要再搭配点甜点或三明治吗？",
        highlights: [
          { phrase: "Sure thing", meaningZh: "没问题、当然（比 Yes 更自然）" },
          { phrase: "light ice", meaningZh: "少冰" },
        ],
      },
      {
        en: "Got it, no nuts at all. Our avocado toast is completely nut-free and super fresh—want to try it?",
        zh: "明白，完全不含坚果。我们的牛油果吐司完全无坚果而且很新鲜，想试试吗？",
        highlights: [
          { phrase: "nut-free", meaningZh: "不含坚果的" },
        ],
      },
      {
        en: "Of course, I'll bring the card machine right over. Did everything hit the spot today?",
        zh: "当然，我马上把刷卡机拿过来。今天的餐点还合你胃口吗？",
        highlights: [
          { phrase: "hit the spot", meaningZh: "（食物饮品）正合心意、超解馋" },
        ],
      },
    ],
  },
  {
    id: "hotel-checkin",
    number: 2,
    titleZh: "酒店入住与换房",
    titleEn: "Hotel Check-in & Room Change",
    descriptionZh: "沟通房间问题并礼貌要求更换",
    category: "出行",
    openingLineEn:
      "Good evening! Welcome to Harbor Hotel. How can I help you with your stay?",
    openingLineZh: "晚上好！欢迎来到海港酒店。关于您的入住，有什么我可以帮您的？",
    mockHints: ["quiet room", "air conditioner", "switch", "higher floor"],
    mockUserSamples: [
      "Hi, my room is very noisy because it faces the street. Can I change to another room?",
      "Also the air conditioner is a bit loud. Is there a quieter room on a higher floor?",
      "Thank you so much. Do I need to pack my bags right now?",
    ],
    mockCoachReplies: [
      {
        en: "I'm really sorry about the street noise! Let me check if we have a quiet room facing the courtyard—do you prefer a higher floor?",
        zh: "真抱歉街边太吵了！我帮您查一下有没有朝中庭的安静房间——您偏好高楼层吗？",
        highlights: [
          { phrase: "facing the courtyard", meaningZh: "朝向中庭的" },
        ],
      },
      {
        en: "Good news, we have a newly renovated room on the 9th floor available right now. Would you like me to make new key cards?",
        zh: "好消息，9 楼有一间刚翻新过的房间现在空着。需要我帮您做新房卡吗？",
        highlights: [
          { phrase: "newly renovated", meaningZh: "刚翻新过的" },
        ],
      },
      {
        en: "Whenever you're ready, our bellhop can help move your luggage. When would be a good time to switch?",
        zh: "您什么时候方便都可以，我们的行李员可以帮您搬行李。您想几点换过去？",
        highlights: [
          { phrase: "Whenever you're ready", meaningZh: "随时等你方便的时候" },
        ],
      },
    ],
  },
  {
    id: "work-standup",
    number: 3,
    titleZh: "职场会议汇报",
    titleEn: "Work Standup / Meeting Update",
    descriptionZh: "简明同步进度、卡点与下一步计划",
    category: "职场",
    openingLineEn:
      "Morning! We're doing our quick standup. How's your task moving along this week?",
    openingLineZh: "早呀！我们来开个简短站会。你这周手头的任务推进得怎么样？",
    mockHints: ["on track", "blocker", "follow up", "wrap up"],
    mockUserSamples: [
      "Yesterday I finished the homepage design, and today I am working on the mobile layout.",
      "I have one small problem waiting for the API data from the backend team.",
      "Once I get that, I think I can finish everything by Thursday afternoon.",
    ],
    mockCoachReplies: [
      {
        en: "Nice progress on the homepage! Is there anything blocking you on the mobile layout right now?",
        zh: "首页进度很不错！移动端布局这边目前有什么卡点吗？",
        highlights: [
          { phrase: "blocking you", meaningZh: "卡住你的进度" },
        ],
      },
      {
        en: "Gotcha, thanks for flagging that early. Do you want me to follow up with the backend lead after this call?",
        zh: "了解，谢谢提前同步风险。需要我会后帮你跟进一下后端负责人吗？",
        highlights: [
          { phrase: "flagging that early", meaningZh: "提前标出/同步这个问题" },
          { phrase: "follow up with", meaningZh: "跟进联系某人" },
        ],
      },
      {
        en: "Thursday afternoon sounds super realistic. What's the main thing you'll wrap up right after standup?",
        zh: "周四下午听起来非常稳妥。站会结束后你打算先收尾哪一块？",
        highlights: [
          { phrase: "wrap up", meaningZh: "收尾完成" },
        ],
      },
    ],
  },
  {
    id: "airport-checkin",
    number: 4,
    titleZh: "机场值机与登机沟通",
    titleEn: "Airport Check-in & Boarding",
    descriptionZh: "选座、托运行李与延误改签",
    category: "出行",
    openingLineEn:
      "Hi, may I see your passport and booking confirmation? Are you checking any bags today?",
    openingLineZh: "您好，请出示一下护照和订票确认单。今天有需要托运的行李吗？",
    mockHints: ["aisle seat", "carry-on", "layover", "rebook"],
    mockUserSamples: [
      "Yes, I have one suitcase to check in. Could I have a window seat if possible?",
      "My connecting flight is a bit tight. Will my luggage go straight to the final destination?",
      "Thanks! Which gate should I go to, and when does boarding start?",
    ],
    mockCoachReplies: [
      {
        en: "Let me look—yes, I have 14A open near the wing! Would you like me to assign that window seat?",
        zh: "我看看——机翼附近 14A 还空着！需要我帮你安排这个靠窗座吗？",
        highlights: [{ phrase: "window seat", meaningZh: "靠窗座位" }],
      },
      {
        en: "Yes, your bag is tagged all the way through, so no need to pick it up during the layover. Do you need a boarding pass for the second leg?",
        zh: "是的，您的行李已直挂到终点，中转时不用取。需要第二段航班的登机牌吗？",
        highlights: [
          { phrase: "tagged all the way through", meaningZh: "行李直挂到终点站" },
          { phrase: "layover", meaningZh: "中转停留" },
        ],
      },
      {
        en: "You're leaving from Gate B12, and boarding starts at 2:15 PM. Anything else I can help you with?",
        zh: "您在 B12 登机口登机，下午 2:15 开始登机。还有其他需要帮忙的吗？",
        highlights: [{ phrase: "boarding starts", meaningZh: "开始登机" }],
      },
    ],
  },
  {
    id: "shopping-return",
    number: 5,
    titleZh: "超市/商场购物与退换货",
    titleEn: "Shopping & Returning an Item",
    descriptionZh: "询问尺码、折扣及退换理由",
    category: "生活",
    openingLineEn:
      "Hi there! Are you looking for something specific today, or making a return?",
    openingLineZh: "你好！今天是想找什么特定款式，还是来办理退换货呢？",
    mockHints: ["receipt", "exchange", "runs small", "store credit"],
    mockUserSamples: [
      "I bought this jacket last week, but it's a bit too tight on the shoulders.",
      "I still have the receipt and the tag is still on. Can I change it to a larger size?",
      "If you don't have medium in black, do you have it in navy blue?",
    ],
    mockCoachReplies: [
      {
        en: "No problem at all! Since the tag is still on, would you like to exchange it for a size up or get a refund?",
        zh: "完全没问题！既然吊牌还在，您是想换大一码还是直接退款？",
        highlights: [{ phrase: "a size up", meaningZh: "大一码" }],
      },
      {
        en: "Let me check the back—we're out of stock in black Medium. Would you be open to trying navy blue?",
        zh: "我去仓库看看——黑色 M 码已经断码了。您愿意试试藏青色吗？",
        highlights: [
          { phrase: "check the back", meaningZh: "去仓库查货" },
          { phrase: "out of stock", meaningZh: "缺货/断码" },
        ],
      },
      {
        en: "We do have navy blue in Medium right here! Want to try it on in the fitting room first?",
        zh: "藏青色 M 码刚好还有一件！要不要先去试衣间试穿一下？",
        highlights: [{ phrase: "try it on", meaningZh: "试穿一下" }],
      },
    ],
  },
  {
    id: "ride-directions",
    number: 6,
    titleZh: "打车与问路指路",
    titleEn: "Taking a Ride & Asking for Directions",
    descriptionZh: "确认路线、下车点与交通方式",
    category: "出行",
    openingLineEn:
      "Hop in! I see we're heading to Central Station—do you have a preferred route?",
    openingLineZh: "快上车！我看到咱们去中央车站，您有偏好的路线吗？",
    mockHints: ["drop me off", "traffic", "shortcut", "entrance"],
    mockUserSamples: [
      "Whichever way is faster, I'm in a bit of a hurry to catch a train.",
      "Could you please drop me off near the East Entrance instead of the main gate?",
      "Great, about how many minutes do you think it will take with this traffic?",
    ],
    mockCoachReplies: [
      {
        en: "Got it, I'll take the riverside road to skip the downtown traffic. Which entrance works best for your train?",
        zh: "明白，我走滨江路避开市中心堵车。哪个入口离您坐车最方便？",
        highlights: [{ phrase: "skip the downtown traffic", meaningZh: "避开市中心堵车" }],
      },
      {
        en: "East Entrance, no problem! That's actually much less crowded right now. What time does your train leave?",
        zh: "东口没问题！那边现在人少多了。您的火车几点发车？",
      },
      {
        en: "We should be there in about 12 minutes, plenty of time to spare. Do you have bags in the trunk?",
        zh: "大概 12 分钟就能到，时间绰绰有余。后备箱里有行李吗？",
        highlights: [{ phrase: "plenty of time to spare", meaningZh: "时间绰绰有余" }],
      },
    ],
  },
  {
    id: "weekend-plans",
    number: 7,
    titleZh: "周末计划与约饭",
    titleEn: "Making Weekend Plans",
    descriptionZh: "邀请朋友、协商时间地点",
    category: "社交",
    openingLineEn:
      "Hey! It's finally almost Friday. Got any fun plans for the weekend?",
    openingLineZh: "嗨！终于快周五啦。周末有什么好玩的安排吗？",
    mockHints: ["grab brunch", "rain check", "up for", "around noon"],
    mockUserSamples: [
      "Not really yet! I was thinking we could grab some food together on Saturday.",
      "Maybe around 12:30? There's a new Thai restaurant near the park I want to try.",
      "Sounds awesome! Should I book a table for us in advance?",
    ],
    mockCoachReplies: [
      {
        en: "Ooh, I'm totally up for that! Are you thinking lunch or dinner on Saturday?",
        zh: "哇，我超想去！你打算周六吃午饭还是晚饭？",
        highlights: [{ phrase: "totally up for that", meaningZh: "完全赞成、很想去" }],
      },
      {
        en: "12:30 at the new Thai spot sounds amazing—I heard it's a hidden gem. Should we invite anyone else?",
        zh: "12:30 去那家新泰餐太棒了——听说是个宝藏小店。要不要再叫上别人？",
        highlights: [{ phrase: "hidden gem", meaningZh: "宝藏小店/好去处" }],
      },
      {
        en: "Yes, booking ahead is smart for a Saturday. Let's pencil it in and grab coffee after!",
        zh: "对，周六提前订座比较稳。那咱们先定下来，吃完再顺便喝杯咖啡！",
        highlights: [{ phrase: "pencil it in", meaningZh: "先暂定记到日程里" }],
      },
    ],
  },
  {
    id: "small-talk",
    number: 8,
    titleZh: "新朋友破冰闲聊",
    titleEn: "Small Talk with a New Friend",
    descriptionZh: "聊兴趣爱好、近况与城市生活",
    category: "社交",
    openingLineEn:
      "Hey, I don't think we've met yet—I'm Alex! How do you know the host?",
    openingLineZh: "嗨，咱们好像还没见过——我叫 Alex！你是怎么认识今天主人的？",
    mockHints: ["moved here", "into", "unwind", "vibe"],
    mockUserSamples: [
      "Nice to meet you, Alex! We used to work together at my old company.",
      "I've lived in this city for about three years, and I really love the coffee culture here.",
      "On weekends I usually go hiking or check out small art exhibitions.",
    ],
    mockCoachReplies: [
      {
        en: "Oh cool, small world! How long have you been living in the city?",
        zh: "哇好巧，世界真小！你搬来这座城市住多久了？",
        highlights: [{ phrase: "small world", meaningZh: "世界真小" }],
      },
      {
        en: "Same here, I love the chill vibe here! What do you usually do to unwind on weekends?",
        zh: "我也是，特别喜欢这里的松弛氛围！你周末一般怎么放松解压？",
        highlights: [
          { phrase: "chill vibe", meaningZh: "松弛舒服的氛围" },
          { phrase: "unwind", meaningZh: "放松解压" },
        ],
      },
      {
        en: "Hiking is such a great way to recharge. Do you have a favorite trail nearby?",
        zh: "徒步真是超棒的充电方式。附近有你最喜欢的徒步路线吗？",
        highlights: [{ phrase: "recharge", meaningZh: "给自己充电/恢复精力" }],
      },
    ],
  },
  {
    id: "doctor-pharmacy",
    number: 9,
    titleZh: "看病与药店买药",
    titleEn: "Doctor Visit & Pharmacy",
    descriptionZh: "描述常见症状并询问用药方式",
    category: "生活",
    openingLineEn:
      "Hi, welcome to the pharmacy. What symptoms are you dealing with today?",
    openingLineZh: "您好，欢迎来到药房。您今天主要是哪些不舒服的症状？",
    mockHints: ["sore throat", "non-drowsy", "dosage", "over-the-counter"],
    mockUserSamples: [
      "I've had a sore throat and a runny nose since yesterday evening.",
      "No fever, just feeling a bit tired. Do you have something that won't make me sleepy?",
      "Got it. How many pills should I take a day, and should I take them after meals?",
    ],
    mockCoachReplies: [
      {
        en: "Sorry you're feeling under the weather! Have you had a fever or body aches as well?",
        zh: "真抱歉你身体不太舒服！除了这些，有发烧或浑身酸痛吗？",
        highlights: [{ phrase: "under the weather", meaningZh: "身体有点不舒服" }],
      },
      {
        en: "Yes, this non-drowsy cold relief works great during the day. Are you taking any other medication right now?",
        zh: "有的，这款不犯困的感冒药白天吃效果很好。你目前还在吃其他药吗？",
        highlights: [{ phrase: "non-drowsy", meaningZh: "不引起嗜睡/不犯困的" }],
      },
      {
        en: "Take one tablet every six hours after a meal, and drink plenty of water. Do you also want some throat lozenges?",
        zh: "每 6 小时饭后吃一片，多喝温水。需要顺便拿一盒润喉糖吗？",
        highlights: [{ phrase: "throat lozenges", meaningZh: "润喉糖" }],
      },
    ],
  },
  {
    id: "gym-hobby",
    number: 10,
    titleZh: "健身房/兴趣班咨询",
    titleEn: "Gym & Hobby Class Inquiry",
    descriptionZh: "了解课程安排、费用与体验课",
    category: "生活",
    openingLineEn:
      "Welcome to Pulse Studio! Are you interested in a membership or trying out a class?",
    openingLineZh: "欢迎来到 Pulse 工作室！您是想了解会员卡，还是先体验一节课？",
    mockHints: ["trial class", "beginner-friendly", "cancel anytime", "schedule"],
    mockUserSamples: [
      "I'm interested in trying a beginner yoga or pilates class first.",
      "How much is a monthly pass, and is there any commitment period?",
      "That sounds fair. Can I sign up for a trial session this Thursday evening?",
    ],
    mockCoachReplies: [
      {
        en: "Awesome, both are super beginner-friendly! Are you looking for morning or evening classes?",
        zh: "太棒了，这两门对新手都非常友好！您偏向早上还是晚上的课？",
        highlights: [{ phrase: "beginner-friendly", meaningZh: "对新手友好的" }],
      },
      {
        en: "Our monthly pass is $65 and you can cancel anytime with no strings attached. Want to book a free trial class first?",
        zh: "我们的月卡是 65 美元，随时可取消没有任何套路。要先约节免费体验课吗？",
        highlights: [
          { phrase: "cancel anytime", meaningZh: "随时可取消" },
          { phrase: "no strings attached", meaningZh: "没有任何附加条件" },
        ],
      },
      {
        en: "Thursday at 7 PM has two spots left! What name and email should I put down for you?",
        zh: "周四晚上 7 点还剩两个名额！我帮您登记一下姓名和邮箱？",
        highlights: [{ phrase: "spots left", meaningZh: "剩余名额" }],
      },
    ],
  },
  {
    id: "movie-show",
    number: 11,
    titleZh: "电影/剧集/播客讨论",
    titleEn: "Talking About a Movie or Show",
    descriptionZh: "分享观后感与推荐理由",
    category: "社交",
    openingLineEn:
      "I need something new to watch tonight! Have you seen any good movies or shows lately?",
    openingLineZh: "我今晚剧荒了！你最近有没有看到什么好看的电影或剧？",
    mockHints: ["binge-watch", "plot twist", "hooked", "worth watching"],
    mockUserSamples: [
      "Yes! I just finished a mystery show last night and I couldn't stop watching.",
      "The acting is amazing, and the ending completely surprised me.",
      "It's only eight episodes, so you can easily finish it over a weekend.",
    ],
    mockCoachReplies: [
      {
        en: "Ooh, I love a good mystery! What got you hooked—just remember, no spoilers!",
        zh: "哇我超爱悬疑剧！是什么让你一下子入坑的？记得别剧透哦！",
        highlights: [
          { phrase: "got you hooked", meaningZh: "让你一下子入坑/上头" },
          { phrase: "no spoilers", meaningZh: "别剧透" },
        ],
      },
      {
        en: "A wild plot twist always wins me over. How many episodes is it?",
        zh: "精彩的大反转最戳我了。这部剧一共多少集？",
        highlights: [{ phrase: "plot twist", meaningZh: "剧情大反转" }],
      },
      {
        en: "Eight episodes is perfect to binge-watch! Which platform is it streaming on?",
        zh: "8 集刚好适合一口气刷完！它在哪个平台播？",
        highlights: [{ phrase: "binge-watch", meaningZh: "一口气刷完剧" }],
      },
    ],
  },
  {
    id: "time-off",
    number: 12,
    titleZh: "职场请假与改期",
    titleEn: "Requesting Time Off & Rescheduling",
    descriptionZh: "礼貌说明原因并交接安排",
    category: "职场",
    openingLineEn:
      "Hey, you mentioned wanting to chat about next week's schedule—what's up?",
    openingLineZh: "嗨，你刚才说想聊聊下周的日程安排——怎么啦？",
    mockHints: ["take a day off", "hand over", "reschedule", "cover for me"],
    mockUserSamples: [
      "I'd like to take next Friday off because I have a family event out of town.",
      "I'll finish all my deliverables by Thursday and hand over any urgent tasks to Sam.",
      "Also, could we move our Friday 1-on-1 to Thursday morning instead?",
    ],
    mockCoachReplies: [
      {
        en: "Thanks for the heads-up! Next Friday looks doable—who can cover for you if anything urgent pops up?",
        zh: "谢谢提前打招呼！下周五没问题——如果临时有急事，谁能帮你顶一下？",
        highlights: [
          { phrase: "heads-up", meaningZh: "提前打招呼/提醒" },
          { phrase: "cover for you", meaningZh: "帮你顶班/兜底" },
        ],
      },
      {
        en: "That's super thoughtful—Sam is a great backup. Do we need to reschedule any recurring meetings?",
        zh: "你想得很周到，Sam 很靠谱。咱们需要把例会改期吗？",
        highlights: [{ phrase: "reschedule", meaningZh: "改期/重新排时间" }],
      },
      {
        en: "Thursday at 10 AM works great for me! Enjoy the family event—anything else before we wrap?",
        zh: "周四上午 10 点我完全可以！祝家庭聚会玩得开心，还有别的事吗？",
      },
    ],
  },
  {
    id: "customer-service",
    number: 13,
    titleZh: "客服投诉与售后沟通",
    titleEn: "Customer Service & Troubleshooting",
    descriptionZh: "反馈订单或账单问题并寻求解决",
    category: "生活",
    openingLineEn:
      "Thanks for reaching out to support! Could you tell me what happened with your order?",
    openingLineZh: "感谢联系客服！能告诉我一下您的订单出了什么问题吗？",
    mockHints: ["charged twice", "damaged", "replacement", "order number"],
    mockUserSamples: [
      "Hi, my package arrived today, but the item inside was broken.",
      "Also, I noticed I was charged twice on my credit card statement.",
      "I'd prefer a replacement for the broken item and a refund for the extra charge.",
    ],
    mockCoachReplies: [
      {
        en: "I'm so sorry it arrived damaged! Could you share your order number so I can pull up your account?",
        zh: "真抱歉寄到时损坏了！能给我一下订单号，我帮您调出账户记录吗？",
        highlights: [
          { phrase: "arrived damaged", meaningZh: "寄到时已损坏" },
          { phrase: "pull up your account", meaningZh: "调出你的账户信息" },
        ],
      },
      {
        en: "I see the duplicate charge right here—let's fix both right away. Would you prefer a replacement or a full refund?",
        zh: "我看到那笔重复扣款了——我马上把两个问题一起解决。破损商品您希望补发新品还是全额退款？",
        highlights: [{ phrase: "duplicate charge", meaningZh: "重复扣款" }],
      },
      {
        en: "Done! Your replacement ships tomorrow and the extra charge will refund in 3 business days. Want a confirmation email?",
        zh: "办妥啦！新品明天发出，多扣的款项 3 个工作日内退回。需要给您发一封确认邮件吗？",
        highlights: [{ phrase: "business days", meaningZh: "工作日" }],
      },
    ],
  },
  {
    id: "renting-maintenance",
    number: 14,
    titleZh: "租房看房与生活维修",
    titleEn: "Renting & Home Maintenance",
    descriptionZh: "沟通房屋设施、报修与房租细节",
    category: "生活",
    openingLineEn:
      "Hi, this is the property manager. You sent a message about your apartment—what's going on?",
    openingLineZh: "您好，我是物业经理。看到您发消息说公寓有点问题，具体是什么情况？",
    mockHints: ["leaking", "utilities", "maintenance", "stop by"],
    mockUserSamples: [
      "Hi! The kitchen sink has been leaking since this morning, and water is getting on the floor.",
      "I put a bucket under it for now, but I think a plumber needs to take a look.",
      "I'll be home tomorrow afternoon after 2 PM if someone can come fix it.",
    ],
    mockCoachReplies: [
      {
        en: "Oh no, thanks for letting me know quickly! Is it dripping slowly or leaking pretty fast?",
        zh: "哎呀，谢谢您这么快通知我！现在是慢慢滴水还是漏得挺快的？",
      },
      {
        en: "Smart move putting a bucket there to prevent water damage. When can our plumber stop by?",
        zh: "放个桶接水防止泡水损坏太机智了。水管工什么时候方便上门看一眼？",
        highlights: [
          { phrase: "water damage", meaningZh: "泡水损坏" },
          { phrase: "stop by", meaningZh: "顺道上门/过来一趟" },
        ],
      },
      {
        en: "Perfect, I'll schedule him for tomorrow at 2:30 PM. Would you like him to call before arriving?",
        zh: "好的，我帮您约明天下午 2:30。需要他来之前给您打个电话吗？",
      },
    ],
  },
  {
    id: "party-catchup",
    number: 15,
    titleZh: "聚会分享最近的新鲜事",
    titleEn: "Catching Up at a Party",
    descriptionZh: "自然讲述近期趣事或旅行见闻",
    category: "社交",
    openingLineEn:
      "Long time no see! You look great—what have you been up to lately?",
    openingLineZh: "好久不见！你气色真好——最近都在忙些什么新鲜事呀？",
    mockHints: ["road trip", "spontaneous", "highlight", "recharge"],
    mockUserSamples: [
      "So good to see you! I actually just got back from a short trip to the coast.",
      "The best part was finding a tiny local seafood place with an amazing sunset view.",
      "It was super relaxing, and now I'm trying to keep that chill energy back at work.",
    ],
    mockCoachReplies: [
      {
        en: "No way, the coast sounds dreamy! What was the highlight of the trip?",
        zh: "真的吗，海边听起来太梦幻了！这趟旅行最高光的瞬间是什么？",
        highlights: [{ phrase: "highlight of the trip", meaningZh: "这趟旅行的高光时刻" }],
      },
      {
        en: "Fresh seafood plus a sunset view—sounds off the beaten path! Did you go with friends or solo?",
        zh: "新鲜海鲜配日落——听起来超级小众宝藏！你是和朋友去的还是独自去的？",
        highlights: [{ phrase: "off the beaten path", meaningZh: "小众不扎堆的地方" }],
      },
      {
        en: "Haha, unplugging for a few days always resets my mood. What's next on your travel list?",
        zh: "哈哈，彻底断网放空几天真的超解压。你下一个想去哪儿玩？",
        highlights: [{ phrase: "unplugging", meaningZh: "断网放空、远离工作" }],
      },
    ],
  },
];

export const SCENARIOS: Scenario[] = RAW_SCENARIOS.map((item) => ({
  ...item,
  track: "adult" as const,
  vocab: SCENARIO_VOCAB[item.id] ?? [],
}));

export const ALL_SCENARIOS: Scenario[] = [
  ...PRESCHOOL_SCENARIOS,
  ...PRIMARY_SCENARIOS,
  ...JUNIOR_SCENARIOS,
  ...SCENARIOS,
];

export function getScenariosByTrack(track: AgeTrack): Scenario[] {
  if (track === "preschool") return PRESCHOOL_SCENARIOS;
  if (track === "primary") return PRIMARY_SCENARIOS;
  if (track === "junior") return JUNIOR_SCENARIOS;
  return SCENARIOS;
}

export function getScenarioById(id?: string | null, track?: AgeTrack): Scenario {
  if (id) {
    const found = ALL_SCENARIOS.find((s) => s.id === id);
    if (found) return found;
  }
  return getScenariosByTrack(track ?? "adult")[0];
}

export function getRandomScenario(excludeId?: string, track: AgeTrack = "adult"): Scenario {
  const trackPool = getScenariosByTrack(track);
  const pool = excludeId
    ? trackPool.filter((s) => s.id !== excludeId)
    : trackPool;
  const idx = Math.floor(Math.random() * pool.length);
  return pool[idx] ?? trackPool[0];
}
