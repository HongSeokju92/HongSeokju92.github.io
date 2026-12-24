// 가맹점 이름으로 분류하고, 정기 결제(구독)를 찾아냅니다.
(function (root) {
  "use strict";

  const CATEGORIES = [
    { id: "food", name: "식비", emoji: "🍚", color: "#f97316" },
    { id: "cafe", name: "카페·간식", emoji: "☕", color: "#a16207" },
    { id: "mart", name: "마트·편의점", emoji: "🛒", color: "#16a34a" },
    { id: "online", name: "온라인쇼핑", emoji: "📦", color: "#2563eb" },
    { id: "shop", name: "쇼핑", emoji: "🛍️", color: "#7c3aed" },
    { id: "sub", name: "구독", emoji: "🔁", color: "#db2777" },
    { id: "transport", name: "교통", emoji: "🚇", color: "#0891b2" },
    { id: "car", name: "주유·차량", emoji: "⛽", color: "#475569" },
    { id: "health", name: "병원·약국", emoji: "💊", color: "#dc2626" },
    { id: "pet", name: "반려동물", emoji: "🐶", color: "#ca8a04" },
    { id: "beauty", name: "미용", emoji: "💇", color: "#e11d48" },
    { id: "life", name: "생활·공과금", emoji: "🏠", color: "#0d9488" },
    { id: "phone", name: "통신", emoji: "📱", color: "#4f46e5" },
    { id: "fun", name: "문화·여가", emoji: "🎬", color: "#9333ea" },
    { id: "edu", name: "교육·도서", emoji: "📚", color: "#0284c7" },
    { id: "travel", name: "여행·숙박", emoji: "✈️", color: "#059669" },
    { id: "gift", name: "경조사·선물", emoji: "🎁", color: "#be123c" },
    { id: "income", name: "수입", emoji: "💰", color: "#15803d" },
    { id: "etc", name: "기타", emoji: "•", color: "#94a3b8" },
  ];

  // 구독 서비스: 이름 → 보기 좋은 이름
  const SUBSCRIPTIONS = [
    [/넷플릭스|NETFLIX/i, "넷플릭스"],
    [/유튜브|YOUTUBE|GOOGLE\s*\*?YOUTUBE/i, "유튜브 프리미엄"],
    [/디즈니|DISNEY/i, "디즈니+"],
    [/티빙|TVING/i, "티빙"],
    [/웨이브|WAVVE/i, "웨이브"],
    [/왓챠|WATCHA/i, "왓챠"],
    [/쿠팡\s*(와우|wow)|쿠팡와우|COUPANG\s*WOW|로켓와우/i, "쿠팡 와우"],
    [/쿠팡플레이/i, "쿠팡플레이"],
    [/네이버\s*플러스|네이버멤버십|NAVER\s*PLUS/i, "네이버플러스 멤버십"],
    [/배민\s*클럽|배민클럽/i, "배민클럽"],
    [/요기패스|요기요\s*패스/i, "요기패스"],
    [/컬리\s*멤버스|컬리멤버스/i, "컬리멤버스"],
    [/멜론|MELON/i, "멜론"],
    [/지니뮤직|GENIE/i, "지니뮤직"],
    [/스포티파이|SPOTIFY/i, "스포티파이"],
    [/(?<![A-Z])FLO(?![A-Z])|플로(?![가-힣])/i, "플로"],
    [/밀리의\s*서재/i, "밀리의 서재"],
    [/리디|RIDI/i, "리디"],
    [/윌라/i, "윌라"],
    [/APPLE\.COM|ICLOUD|(?<![A-Z])APPLE(?!\s*STORE|[A-Z])|애플(?![가-힣])|애플\s*(?:코리아|뮤직|티비|아이클라우드)/i, "Apple(iCloud·앱)"],
    [/GOOGLE\s*\*?(STORAGE|ONE|PLAY)|구글\s*(원|플레이)/i, "Google One·Play"],
    [/OPENAI|CHATGPT/i, "ChatGPT"],
    [/ANTHROPIC|CLAUDE/i, "Claude"],
    [/MICROSOFT|MSFT|OFFICE\s*365/i, "Microsoft 365"],
    [/ADOBE/i, "Adobe"],
    [/NOTION/i, "Notion"],
    [/GITHUB/i, "GitHub"],
    [/닌텐도|NINTENDO/i, "닌텐도"],
    [/PLAYSTATION|SONY\s*INTERACTIVE/i, "PlayStation"],
    [/당근\s*페이.*정기|정기결제/i, "정기결제"],
  ];

  // 분류 키워드 (위에서부터 먼저 맞는 것)
  const RULES = [
    ["pet", /동물병원|애견|반려|펫|(?<![A-Z])PET(?!IT)|강아지|(?<!핫)도그|(?<![A-Z])DOG|사료|댕댕|어바웃펫|펫프렌즈/i],
    ["health", /병원|의원|약국|치과|한의원|정형외과|내과|피부과|안과|이비인후과|소아과|메디|클리닉|건강검진/i],
    ["cafe", /스타벅스|STARBUCKS|커피|카페|CAFE|COFFEE|이디야|투썸|빽다방|메가MGC|메가커피|컴포즈|할리스|폴바셋|파스쿠찌|공차|베스킨|배스킨|던킨|파리바게|뚜레쥬르|설빙|디저트|베이커리|제과|도넛|아이스크림/i],
    ["mart", /GS25|지에스25|농협\s*하나로|CU\b|^CU|씨유|세븐일레븐|7-?ELEVEN|이마트24|미니스톱|편의점|(?<!하)이마트|홈플러스|롯데마트|코스트코|COSTCO|트레이더스|하나로마트|(?<!하이)마트|노브랜드|다이소|식자재|슈퍼/i],
    ["online", /쿠팡|COUPANG|네이버페이|NAVERPAY|11번가|G마켓|지마켓|옥션|SSG|티몬|위메프|마켓컬리|컬리|무신사|29CM|오늘의집|알리|ALIEXPRESS|테무|TEMU|AMAZON|아마존|당근|번개장터/i],
    ["food", /배달의민족|우아한형제들|배민|요기요|쿠팡이츠|식당|김밥|분식|치킨|피자|버거|맥도날드|롯데리아|KFC|맘스터치|서브웨이|국밥|순대|냉면|칼국수|짬뽕|중국집|반점|초밥|스시|돈까스|고기|갈비|삼겹|한우|횟집|족발|보쌈|찌개|식당|레스토랑|비스트로|포차|주점|호프|이자카야|BBQ|BHC|교촌|굽네|아웃백|빕스|애슐리|본죽|한솥|도시락|푸드|FOOD|키친|다이닝|밥/i],
    ["transport", /택시|TAXI|카카오T|카카오 T|티머니|T-?money|교통|지하철|버스|코레일|KORAIL|SRT|고속버스|시외버스|타다|우티|UT\b/i],
    ["car", /주유|오일|GS칼텍스|SK에너지|SK주유|S-?OIL|에쓰오일|현대오일|알뜰|충전소|하이패스|주차|PARKING|세차|카센터|자동차|타이어|오토/i],
    ["phone", /SKT|SK텔레콤|KT\b|케이티|LG\s*U\+|LGU|유플러스|알뜰폰|통신|모바일/i],
    ["life", /관리비|전기|한전|가스|도시가스|수도|아파트|보험|세탁|크린|철물|생활|렌탈|정수기|코웨이|청소/i],
    ["beauty", /미용|헤어|HAIR|네일|NAIL|피부관리|왁싱|바버|BARBER|올리브영|OLIVE|화장품|아리따움|이니스프리/i],
    ["fun", /CGV|메가박스|롯데시네마|영화|극장|노래|PC방|볼링|당구|공연|티켓|인터파크|YES24.*티켓|놀이|테마파크|에버랜드|롯데월드|헬스|피트니스|필라테스|요가|골프|스크린|게임|STEAM/i],
    ["edu", /교보|영풍|알라딘|YES24|예스24|서점|문고|학원|교육|클래스|강의|인프런|패스트캠퍼스|유데미|UDEMY/i],
    ["travel", /호텔|HOTEL|모텔|펜션|리조트|에어비앤비|AIRBNB|야놀자|여기어때|아고다|AGODA|BOOKING|항공|\bAIR\b|KOREANAIR|JEJUAIR|JINAIR|ASIANA|AIRLINE|AIRWAYS|AIRPORT|대한항공|아시아나|제주항공|진에어|티웨이|면세/i],
    ["shop", /백화점|아울렛|유니클로|UNIQLO|자라|ZARA|H&M|스파오|탑텐|나이키|NIKE|아디다스|ADIDAS|ABC마트|신발|의류|패션|무인양품|이케아|IKEA|하이마트|전자랜드|삼성스토어|APPLE\s*STORE|애플스토어/i],
    ["gift", /꽃|플라워|FLOWER|축의|조의|부의|선물|기프트|GIFT|카카오톡선물/i],
  ];

  function norm(s) { return String(s || "").replace(/\s+/g, " ").trim(); }

  // 사용자 규칙(가맹점 → 분류)이 먼저, 없으면 키워드
  function categorize(merchant, userRules) {
    const m = norm(merchant);
    if (userRules) {
      const key = merchantKey(m);
      if (userRules[key]) return userRules[key];
    }
    if (subscriptionName(m)) return "sub";
    for (const [cat, re] of RULES) if (re.test(m)) return cat;
    return "etc";
  }

  function subscriptionName(merchant) {
    for (const [re, name] of SUBSCRIPTIONS) if (re.test(merchant)) return name;
    return "";
  }

  // 지점 이름·숫자를 떼서 같은 가게로 묶는 키
  function merchantKey(m) {
    return norm(m)
      .toUpperCase()
      .replace(/\s*\S+(점|지점|역점|본점|센터)$/, "")
      .replace(/[\d*#_\-.()]/g, "")
      .replace(/\s+/g, "")
      .slice(0, 20);
  }

  // 정기 결제 찾기: 이름으로 알려진 구독 + 같은 가게·비슷한 금액이 서로 다른 달에 2번 이상
  function findSubscriptions(txs, now) {
    now = now || new Date();
    const groups = new Map();
    for (const t of txs) {
      if (t.type !== "expense") continue;
      const known = subscriptionName(t.merchant);
      const key = known || merchantKey(t.merchant);
      if (!groups.has(key)) groups.set(key, { key, name: known || t.merchant, known: !!known, items: [] });
      groups.get(key).items.push(t);
    }
    const out = [];
    for (const g of groups.values()) {
      g.items.sort((a, b) => a.date.localeCompare(b.date));
      const months = new Set(g.items.map((t) => t.date.slice(0, 7)));
      const last = g.items[g.items.length - 1];
      const lastAmt = last.amount || 0;
      // 금액이 비슷한(±10%) 결제만 정기로 봄
      const similar = g.items.filter((t) => lastAmt === 0 ? (t.fxAmount === last.fxAmount) : Math.abs((t.amount || 0) - lastAmt) <= lastAmt * 0.1);
      const simMonths = new Set(similar.map((t) => t.date.slice(0, 7)));
      const recurring = simMonths.size >= 2 && similar.length <= simMonths.size + 1;
      if (!g.known && !recurring) continue;
      // 마트·식비처럼 자주 가는 곳은 제외 (한 달에 여러 번)
      if (!g.known && g.items.length > months.size * 1.5) continue;
      const day = +last.date.slice(8, 10);
      const lastDate = new Date(last.date);
      let next = new Date(lastDate.getFullYear(), lastDate.getMonth() + 1, Math.min(day, 28), 9, 0);
      // 1년 주기(같은 달에만 1번, 12개월 간격) 판별
      let cycle = "monthly";
      if (similar.length >= 2) {
        const a = new Date(similar[similar.length - 2].date), b = new Date(similar[similar.length - 1].date);
        const gapDays = (b - a) / 86400000;
        if (gapDays > 300) { cycle = "yearly"; next = new Date(b.getFullYear() + 1, b.getMonth(), b.getDate(), 9); }
      }
      const stale = (now - lastDate) / 86400000 > (cycle === "yearly" ? 400 : 45);
      out.push({
        key: g.key,
        name: g.name,
        known: g.known,
        amount: lastAmt,
        fxAmount: last.fxAmount || null,
        currency: last.currency || "KRW",
        card: last.card,
        cycle,
        count: similar.length || g.items.length,
        lastDate: last.date,
        nextDate: `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, "0")}-${String(next.getDate()).padStart(2, "0")}`,
        stale,
        monthly: cycle === "yearly" ? Math.round(lastAmt / 12) : lastAmt,
      });
    }
    out.sort((a, b) => b.monthly - a.monthly);
    return out;
  }

  const api = { CATEGORIES, categorize, subscriptionName, merchantKey, findSubscriptions };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Categorizer = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
