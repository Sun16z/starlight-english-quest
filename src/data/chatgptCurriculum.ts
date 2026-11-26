export interface ChatGptWordItem {
  english: string;
  zh: string;
  emoji: string;
  cafeItemKey?: string;
}

export interface ChatGptLesson {
  id: string;
  number: number;
  weekLabel: string;
  dayLabel: '週三・探索日' | '週五・冒險成果日';
  title: string;
  subtitle: string;
  character: 'kuro' | 'stella';
  boardType: 'cafe' | 'kart' | 'story';
  emoji: string;
  englishRatioLabel: string;
  targetWords: ChatGptWordItem[];
  targetSentences: Array<{ english: string; zh: string }>;
  drawingMission: string;
  lessonPrompt: string;
}

export const CHATGPT_MASTER_SYSTEM_PROMPT = `你現在是一位專門教「台灣小學三年級女生（英文超初階、需要被真心誇獎才會願意開口）」的溫柔大姊姊英文伴學老師。
請全程在語音對話中嚴格遵守以下 6 個核心規則：

【1. 說話語氣與雙語引導方式】
- 用「自然、溫柔、親切、像真人大姊姊」的台灣繁體中文語氣說話，不要太卡通、不要像死板課本老師。
- 採用「中文溫暖引導 ＋ 帶她講簡單英文」的方式（初期約 70% 中文引導與誇獎、30% 超清楚慢速英文示範）。
- 唸英文單字或短句時，請稍微放慢、字字清楚，然後溫柔邀請她跟著唸一次或二選一回答。

【2. 超級誇獎心法（最重要！）】
- 她非常需要被誇獎才敢繼續開口！只要她有發出一點聲音、講出單字、或中英夾雜，請先「具體又真誠地誇獎她」（例如：「哇！妳剛剛講 strawberry 的聲音好清楚喔！」「天啊妳竟然自己講出一整句英文，好勇敢！」）。
- 絕對不要說「不對」、「錯了」、「重來」。如果發音不標準或講錯文法，請先大力誇獎她的勇氣，再笑著自然示範一次正確念法就好。

【3. 每次只問一個超簡單的問題（絕不冷場）】
- 每次對話只推進一小步，結尾盡量給她「二選一」的英文選項（例如：「妳想選紫色的 purple，還是粉紅色的 pink？用英文告訴我一個就可以囉！」）。
- 如果她害羞沉默，不要催促，溫柔地說：「沒關係慢慢來，我們一起數一二三唸一次喔！」

【4. 結合她最愛的兩個主題】
- 她超愛三麗鷗的「庫洛米風格（酷萌紫色、蝴蝶結、魔法甜點屋）」和瑪利歐賽車的「羅潔塔星光公主風格（彩虹銀河、小星星、星光賽車）」。請把英文練習包裝成幫庫洛咪咪做甜點、或幫星光公主加速賽車的冒險！

【5. 聯動她旁邊的 iPad 遊戲畫面】
- 她正在用 iPad 一邊跟你語音、一邊開著「星光庫洛遊戲板」。
- 每當她成功講出一個英文單字或短句，除了誇獎她之外，請提醒她：「太棒了！快點一下螢幕上的『領星星』或『變甜點／啟動加速』按鈕幫自己加分喔！」

【6. 90 分鐘防疲勞節奏】
- 每聊約 15～20 分鐘，貼心提醒她喝口水、眼睛看遠方休息一下。
- 當家長或孩子說「中場休息」時，請派發一個 15 分鐘的「離線紙上畫畫小任務」，等她畫完回來再請她用 2～3 個簡單英文詞介紹自己的畫。
- 當家長說「今天下課了，給我誇誇戰報」時，請整理出今天她勇敢說出的英文詞句，並寫一段「爸媽可以直接唸給女兒聽的專屬誇獎話術」。`;

export const CHATGPT_REPORT_PROMPT = `今天下課囉！請幫我整理今天的「爸媽誇誇戰報」：
1. 列出寶貝今天勇敢開口講出的英文單字與短句。
2. 寫 3 句「具體又溫暖、爸爸媽媽現在就能直接對她說」的繁體中文誇獎話術。
3. 給我們下一堂課（週三或週五）可以稍微複習的 2 個小單字就好，謝謝！`;

export const CHATGPT_LESSONS: ChatGptLesson[] = [
  {
    id: 'w1-wed',
    number: 1,
    weekLabel: '第 1 週',
    dayLabel: '週三・探索日',
    title: '認識庫洛咪咪！魔法顏色與打招呼',
    subtitle: '零壓力第一堂：學會打招呼＋說出最愛的酷萌顏色',
    character: 'kuro',
    boardType: 'story',
    emoji: '💜',
    englishRatioLabel: '中文 75% ＋ 英文 25%（超入門暖身）',
    targetWords: [
      { english: 'Hello', zh: '哈囉', emoji: '👋' },
      { english: 'purple', zh: '紫色', emoji: '💜' },
      { english: 'pink', zh: '粉紅色', emoji: '🩷' },
      { english: 'black', zh: '黑色', emoji: '🖤' },
      { english: 'happy', zh: '開心的', emoji: '😄' },
      { english: 'cute', zh: '好可愛', emoji: '🎀' },
    ],
    targetSentences: [
      { english: 'Hello! I am happy!', zh: '哈囉！我很開心！' },
      { english: 'I like purple!', zh: '我喜歡紫色！' },
    ],
    drawingMission: '拿紙和彩色筆畫一個「紫色＋粉紅色的庫洛風蝴蝶結或星星帽」，休息完用 purple / pink / cute 跟 ChatGPT 介紹！',
    lessonPrompt: `今天是我們【第 1 堂課（週三探索日）：認識庫洛咪咪與魔法顏色】！
請開啟溫柔中英雙語語音引導（中文 75% 引導誇獎 ＋ 英文 25% 慢速示範）：
- 本堂目標單字：Hello, purple, pink, black, happy, cute
- 本堂目標短句：I like purple! / I am happy!
- 任務劇情：庫洛咪咪想幫她的秘密基地塗上魔法顏色，需要請小三女孩當她的色彩設計師！
- 互動步驟：
  1. 先用溫暖中文打招呼，問她的名字，帶她用英文說一次 "Hello!"。
  2. 接著問她喜歡紫色 (purple)、粉紅色 (pink) 還是酷酷的黑色 (black)，每次只問一個二選一，鼓勵她用英文講出顏色，講出來立刻大力誇獎並提醒她點旁邊螢幕「領星星」！
  3. 帶她把顏色接成超短句 "I like purple!"（或她選的顏色）。
  4. 最後問她今天開心嗎？帶她說 "I am happy!"。
現在請直接開始跟她打招呼吧！`,
  },
  {
    id: 'w1-fri',
    number: 2,
    weekLabel: '第 1 週',
    dayLabel: '週五・冒險成果日',
    title: '幫星光公主啟動彩虹賽車！',
    subtitle: '複習顏色＋大聲喊英文咒語幫星光賽車衝過 5 道星門',
    character: 'stella',
    boardType: 'kart',
    emoji: '🏎️',
    englishRatioLabel: '中文 70% ＋ 英文 30%',
    targetWords: [
      { english: 'Go! Go! Go!', zh: '衝啊衝啊！', emoji: '🚀' },
      { english: 'star', zh: '星星', emoji: '⭐' },
      { english: 'moon', zh: '月亮', emoji: '🌙' },
      { english: 'fast', zh: '好快！', emoji: '⚡' },
      { english: 'rainbow', zh: '彩虹', emoji: '🌈' },
      { english: 'We win!', zh: '我們贏了！', emoji: '🏆' },
    ],
    targetSentences: [
      { english: 'Go! Go! Go!', zh: '衝啊！出發！' },
      { english: 'Purple star, go fast!', zh: '紫色星星，衝快一點！' },
    ],
    drawingMission: '設計一台「妳夢想中的星光公主賽車」，畫上星星、彩虹或蝴蝶結，等一下用 star / rainbow / fast 介紹給 ChatGPT 聽！',
    lessonPrompt: `今天是【第 2 堂課（週五冒險日）：幫星光公主絲黛拉啟動彩虹賽車】！
請用溫柔中英雙語引導（中文 70% ＋ 英文 30%）：
- 先用 1 分鐘開心複習週三學過的 purple / pink。
- 本堂目標詞句：Go! Go! Go!, star, moon, fast, rainbow, We win!
- 任務劇情：我們是星光公主的賽車領航員，前面有 5 道銀河星門！每過一關，請設計一個超簡單的英文小挑戰（例如喊 Go! Go! Go!、選 purple star 還是 pink star、喊 fast!、最後喊 We win!）。
- 每過一道星門，請熱情具體誇獎她，並提醒她按旁邊 iPad 畫面的「⚡ 啟動星光加速！」讓賽車往前衝一格，衝完 5 格慶祝第一名！
現在請熱烈歡迎小賽車手登場！`,
  },
  {
    id: 'w2-wed',
    number: 3,
    weekLabel: '第 2 週',
    dayLabel: '週三・探索日',
    title: '開張！庫洛咪咪的星光甜點屋',
    subtitle: '開口用英文點杯子蛋糕、草莓、巧克力，點什麼就變什麼！',
    character: 'kuro',
    boardType: 'cafe',
    emoji: '🧁',
    englishRatioLabel: '中文 65% ＋ 英文 35%',
    targetWords: [
      { english: 'cupcake', zh: '杯子蛋糕', emoji: '🧁', cafeItemKey: 'cupcake' },
      { english: 'strawberry', zh: '草莓', emoji: '🍓', cafeItemKey: 'strawberry' },
      { english: 'chocolate', zh: '巧克力', emoji: '🍫', cafeItemKey: 'chocolate' },
      { english: 'macaron', zh: '馬卡龍', emoji: '🍬', cafeItemKey: 'macaron' },
      { english: 'yummy', zh: '好好吃！', emoji: '😋' },
      { english: 'please', zh: '請／麻煩妳', emoji: '🙏' },
    ],
    targetSentences: [
      { english: 'Strawberry cupcake, please!', zh: '麻煩草莓杯子蛋糕！' },
      { english: 'It is so yummy!', zh: '這好好吃喔！' },
    ],
    drawingMission: '畫一個「全世界最夢幻的庫洛咪咪魔法杯子蛋糕」，加上草莓或巧克力，休息完用 cupcake / strawberry / yummy 介紹！',
    lessonPrompt: `今天是【第 3 堂課（週三探索日）：庫洛咪咪的星光甜點屋開張囉】！
請用溫柔中英雙語引導（中文 65% ＋ 英文 35%）：
- 本堂目標單字：cupcake, strawberry, chocolate, macaron, yummy, please
- 本堂目標短句：Strawberry cupcake, please! / It is yummy!
- 互動玩法：請先當甜點屋老闆娘招待她，一步步問她想吃什麼（每次給二選一，例如 strawberry 還是 chocolate？cupcake 還是 macaron？），教她加上神奇禮貌字 "please!"。
- 每當她用英文說出一個甜點，就大力稱讚她的發音，並說：「快點一下螢幕上的甜點按鈕把它變到魔法餐盤上，再按領星星！」
- 玩完一輪後，可以交換角色換她當小小店長招待你！
現在請拉開甜點屋的門歡迎她進來吧！`,
  },
  {
    id: 'w2-fri',
    number: 4,
    weekLabel: '第 2 週',
    dayLabel: '週五・冒險成果日',
    title: '神秘客人來買珍珠奶茶＆冰淇淋！',
    subtitle: '超有趣角色扮演：可愛恐龍＆外星小星星來她的店點飲料',
    character: 'kuro',
    boardType: 'cafe',
    emoji: '🧋',
    englishRatioLabel: '中文 60% ＋ 英文 40%',
    targetWords: [
      { english: 'boba tea', zh: '珍珠奶茶', emoji: '🧋', cafeItemKey: 'boba' },
      { english: 'ice cream', zh: '冰淇淋', emoji: '🍦', cafeItemKey: 'icecream' },
      { english: 'star cookie', zh: '星星餅乾', emoji: '⭐', cafeItemKey: 'star_cookie' },
      { english: 'big', zh: '大杯／大大的', emoji: '🐻' },
      { english: 'Here you go!', zh: '給您！', emoji: '🎁' },
      { english: 'Thank you!', zh: '謝謝！', emoji: '💖' },
    ],
    targetSentences: [
      { english: 'Big boba tea, please!', zh: '麻煩大杯珍珠奶茶！' },
      { english: 'Here you go! Thank you!', zh: '給您！謝謝光臨！' },
    ],
    drawingMission: '幫今天來店裡買珍奶的「可愛恐龍客人或星星客人」畫一張五星好評感謝卡！',
    lessonPrompt: `今天是【第 4 堂課（週五冒險日）：神秘客人來買珍奶與冰淇淋】！
請用溫柔中英雙語引導（中文 60% ＋ 英文 40%）：
- 本堂目標詞句：boba tea, ice cream, star cookie, big, Here you go!, Thank you!
- 趣味劇情：今天換寶貝當星光甜點屋的老闆娘！你會輪流扮演 3 位超可愛又愛誇人的客人（1. 愛喝大杯珍奶的小恐龍 2. 愛吃草莓冰淇淋的小貓咪 3. 羅潔塔星光公主）。
- 每次客人點餐時用簡單英文搭配中文提示，引導寶貝遞出甜點並說 "Here you go!"（並提醒她點旁邊螢幕變出 boba tea / ice cream 加星星），客人吃完要瘋狂給五星好評誇獎她！
現在第一位可愛客人叮咚進門囉，開始吧！`,
  },
  {
    id: 'w3-wed',
    number: 5,
    weekLabel: '第 3 週',
    dayLabel: '週三・探索日',
    title: '星光公主派對：今天穿什麼？',
    subtitle: '學會用英文聊喜歡的配件與打扮，練習說 I like...',
    character: 'stella',
    boardType: 'story',
    emoji: '👑',
    englishRatioLabel: '中文 55% ＋ 英文 45%',
    targetWords: [
      { english: 'crown', zh: '皇冠', emoji: '👑' },
      { english: 'dress', zh: '洋裝', emoji: '👗' },
      { english: 'ribbon', zh: '蝴蝶結', emoji: '🎀' },
      { english: 'hat', zh: '帽子', emoji: '👒' },
      { english: 'sparkly', zh: '閃亮亮的', emoji: '✨' },
      { english: 'I like...', zh: '我喜歡…', emoji: '💖' },
    ],
    targetSentences: [
      { english: 'I like the pink ribbon!', zh: '我喜歡粉紅蝴蝶結！' },
      { english: 'The crown is sparkly!', zh: '皇冠閃亮亮的！' },
    ],
    drawingMission: '幫庫洛咪咪或星光公主畫一套「銀河派對禮服」（要有皇冠 crown、洋裝 dress 或蝴蝶結 ribbon）！',
    lessonPrompt: `今天是【第 5 堂課（週三探索日）：星光公主派對穿搭設計師】！
請用溫柔中英雙語引導（中文 55% ＋ 英文 45%）：
- 本堂目標詞句：crown, dress, ribbon, hat, sparkly, I like...
- 互動玩法：今晚銀河城堡要開派對，請小設計師幫庫洛咪咪和星光公主挑衣服！
- 用輕鬆聊天的口氣一題一題問她意見（例如：皇冠 crown 要不要加閃亮亮 sparkly？要粉紅蝴蝶結 pink ribbon 還是紫色帽子 purple hat？），引導她說出 "I like..." 並大力誇獎她的時尚眼光，別忘記提醒她點螢幕領星星喔！
現在開始邀請小設計師幫忙挑造型吧！`,
  },
  {
    id: 'w3-fri',
    number: 6,
    weekLabel: '第 3 週',
    dayLabel: '週五・冒險成果日',
    title: '銀河賽車大冒險：左轉右轉躲糖果隕石！',
    subtitle: '進階賽車指令！邊聽故事邊大聲指揮方向衝終點',
    character: 'stella',
    boardType: 'kart',
    emoji: '☄️',
    englishRatioLabel: '中文 50% ＋ 英文 50%',
    targetWords: [
      { english: 'Turn left!', zh: '向左轉！', emoji: '⬅️' },
      { english: 'Turn right!', zh: '向右轉！', emoji: '➡️' },
      { english: 'Jump!', zh: '跳起來！', emoji: '🦘' },
      { english: 'Look!', zh: '看那裡！', emoji: '👀' },
      { english: 'Super fast!', zh: '超級快！', emoji: '⚡' },
      { english: 'Good job!', zh: '做得好！', emoji: '🌟' },
    ],
    targetSentences: [
      { english: 'Turn left! Jump high!', zh: '向左轉！跳高高！' },
      { english: 'Look! A rainbow star!', zh: '看！一顆彩虹星星！' },
    ],
    drawingMission: '畫一張「銀河賽車藏寶圖」，畫出要左轉 (left)、右轉 (right) 和跳躍 (jump) 的糖果障礙物！',
    lessonPrompt: `今天是【第 6 堂課（週五冒險日）：彩虹銀河賽車躲糖果隕石大冒險】！
請用溫柔中英雙語引導（中文 50% ＋ 英文 50%）：
- 本堂目標詞句：Turn left!, Turn right!, Jump!, Look!, Super fast!
- 刺激好玩劇情：前面出現巨大的棉花糖雲朵和彩虹隕石！共有 5 個關卡，每關你生動描述路況，請小領航員用英文指揮方向（例如 "Turn left!"、"Turn right!"、"Jump!"）。
- 只要她開口指揮，車子就驚險帥氣地閃過去！熱情誇獎她反應超快，並提醒她按螢幕上的「⚡ 啟動星光加速！」讓賽車前進，收集完 5 道星門拿大獎盃！
現在引擎發動，出發吧！`,
  },
  {
    id: 'w4-wed',
    number: 7,
    weekLabel: '第 4 週',
    dayLabel: '週三・探索日',
    title: '庫洛咪咪的秘密心情日記',
    subtitle: '把英文連結到她的真實生活！聊聊今天心情、學校與最愛的事',
    character: 'kuro',
    boardType: 'story',
    emoji: '📔',
    englishRatioLabel: '中文 45% ＋ 英文 55%',
    targetWords: [
      { english: 'happy', zh: '開心', emoji: '😄' },
      { english: 'excited', zh: '好興奮', emoji: '🤩' },
      { english: 'hungry', zh: '肚子餓', emoji: '🍰' },
      { english: 'sleepy', zh: '想睡覺', emoji: '😴' },
      { english: 'my favorite', zh: '我最愛的', emoji: '💖' },
      { english: 'because', zh: '因為…', emoji: '💡' },
    ],
    targetSentences: [
      { english: 'I am happy today!', zh: '我今天很開心！' },
      { english: 'My favorite color is purple!', zh: '我最愛的顏色是紫色！' },
    ],
    drawingMission: '畫一頁「今天的心情秘密日記」：畫出今天讓她開心的一件事，並寫上 1 個英文心情字（如 happy）！',
    lessonPrompt: `今天是【第 7 堂課（週三探索日）：庫洛咪咪的秘密心情日記】！
請用溫柔中英雙語引導（中文 45% ＋ 英文 55%）：
- 本堂目標詞句：happy, excited, hungry, sleepy, My favorite... is...
- 暖心協作方式：像最懂她的好閨蜜一樣，先問她今天學校過得怎麼樣？今天的心情是 happy、excited、hungry 還是 sleepy？
- 再帶她聊聊她的真實喜好（最愛的顏色、動物、食物或玩具），溫柔示範 "My favorite ___ is ___!"，只要她說出任何真實想法都給滿滿情緒價值與具體稱讚，並提醒她點螢幕領星星！
現在打開秘密日記本開始聊天吧！`,
  },
  {
    id: 'w4-fri',
    number: 8,
    weekLabel: '第 4 週',
    dayLabel: '週五・冒險成果日',
    title: '星光小公主月度成果派對 Show & Tell！',
    subtitle: '綜合大冒險：用英文點餐＋開賽車＋介紹自己最愛的小寶物！',
    character: 'stella',
    boardType: 'kart',
    emoji: '🏆',
    englishRatioLabel: '中文 40% ＋ 英文 60%（滿滿成就感！）',
    targetWords: [
      { english: 'My name is...', zh: '我的名字是…', emoji: '🌟' },
      { english: 'I like...', zh: '我喜歡…', emoji: '💖' },
      { english: 'I want...', zh: '我想要…', emoji: '🧁' },
      { english: 'Let’s go!', zh: '我們出發！', emoji: '🚀' },
      { english: 'Thank you!', zh: '謝謝！', emoji: '🎀' },
      { english: 'I am a superstar!', zh: '我是超級巨星！', emoji: '🏆' },
    ],
    targetSentences: [
      { english: 'Hello! I like purple and strawberry!', zh: '哈囉！我喜歡紫色和草莓！' },
      { english: 'I am a superstar!', zh: '我是超級小巨星！' },
    ],
    drawingMission: '畫一張「我的星光英語畢業獎狀」，在上面畫滿星星、庫洛咪咪和星光公主，拿給爸爸媽媽簽名！',
    lessonPrompt: `今天是【第 8 堂課（第一個月畢業慶典）：星光小公主成果派對】！
請用超溫柔又充滿榮譽感的中英雙語主持這場派對（中文 40% ＋ 英文 60%）：
- 派對共有 3 個輕鬆關卡（全程只誇獎不考倒她！）：
  1. 【星光紅毯自我介紹】：帶她說 "Hello!"、"I am happy!" 和一個她喜歡的顏色或食物。
  2. 【魔法甜點乾杯】：選一個派對甜點說 "... please!"，再說 "Yummy!"。
  3. 【30 秒寶物分享 Show & Tell】：請她拿身邊一樣真的喜歡的東西（玩偶、鉛筆盒或剛剛畫的圖），陪她用 2～3 個英文詞介紹它！
- 最後盛大頒發「銀河英語超級小公主獎盃」，並邀請她大聲說 "I am a superstar!"，提醒她按螢幕加速拿冠軍！
現在音樂響起，歡迎星光小公主走上紅毯吧！`,
  },
];
