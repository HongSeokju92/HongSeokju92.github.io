const test = require("node:test");
const assert = require("node:assert");
const C = require("../js/categorize.js");

test("키워드 분류", () => {
  const cases = {
    "스타벅스": "cafe", "GS25 강남점": "mart", "쿠팡": "online", "교촌치킨 역삼점": "food",
    "SK주유소": "car", "동물병원": "pet", "넷플릭스": "sub", "OPENAI *CHATGPT SUBSCR": "sub",
    "카카오T택시": "transport", "롯데마트 잠실점": "mart", "연세내과의원": "health",
    "올리브영 강남": "beauty", "하이마트 강남점": "shop", "CGV 용산": "fun", "교보문고": "edu", "알수없는가게": "etc",
  };
  for (const [m, cat] of Object.entries(cases)) assert.strictEqual(C.categorize(m), cat, m);
});

test("사용자 규칙이 먼저", () => {
  const rules = { [C.merchantKey("알수없는가게")]: "gift" };
  assert.strictEqual(C.categorize("알수없는가게", rules), "gift");
});

test("지점이 달라도 같은 가게 키", () => {
  assert.strictEqual(C.merchantKey("스타벅스 역삼점"), C.merchantKey("스타벅스 강남역점"));
});

function tx(date, merchant, amount, extra) {
  return Object.assign({ date, merchant, amount, type: "expense", card: "신한" }, extra);
}

test("구독 찾기: 알려진 서비스 + 반복 결제", () => {
  const txs = [
    tx("2026-10-13T21:40", "넷플릭스", 17000),
    tx("2026-11-13T21:40", "넷플릭스", 17000),
    tx("2026-12-13T21:40", "넷플릭스", 17000),
    tx("2026-10-02T09:00", "헬스장마루", 55000),
    tx("2026-11-02T09:00", "헬스장마루", 55000),
    tx("2026-12-02T09:00", "헬스장마루", 55000),
    // 자주 가는 편의점은 구독 아님
    tx("2026-11-01T09:00", "GS25", 3000), tx("2026-11-05T09:00", "GS25", 3000), tx("2026-11-09T09:00", "GS25", 3000),
    tx("2026-12-01T09:00", "GS25", 3000), tx("2026-12-05T09:00", "GS25", 3000),
    // 한 번뿐인 가게는 아님
    tx("2026-12-10T09:00", "다이소", 5000),
  ];
  const subs = C.findSubscriptions(txs, new Date(2026, 11, 17));
  const names = subs.map((s) => s.name).sort();
  assert.deepStrictEqual(names, ["넷플릭스", "헬스장마루"]);
  const nf = subs.find((s) => s.name === "넷플릭스");
  assert.strictEqual(nf.nextDate, "2027-01-13");
  assert.strictEqual(nf.monthly, 17000);
});

test("이름 일부만 겹치는 가게는 엉뚱한 분류로 가지 않음", () => {
  const cases = {
    "FLOWER": "gift", "플로라꽃집": "gift", "애플망고빙수": "etc", "PETIT카페": "cafe", "명랑핫도그": "etc",
    "AIRPODS 수리": "etc", "지에스25 강남점": "mart", "농협하나로": "mart", "(주)우아한형제들": "food",
    "애플스토어 가로수길": "shop",
  };
  for (const [m, cat] of Object.entries(cases)) assert.strictEqual(C.categorize(m), cat, m);
});

test("원래 맞던 분류는 그대로", () => {
  const cases = {
    "플로": "sub", "FLO": "sub", "APPLE.COM/BILL": "sub", "애플코리아": "sub", "APPLE": "sub",
    "PETFRIENDS": "pet", "펫프렌즈": "pet", "HAPPY DOG": "pet", "KOREAN AIR": "travel", "KOREANAIR": "travel", "JEJUAIR": "travel", "하나로마트": "mart",
  };
  for (const [m, cat] of Object.entries(cases)) assert.strictEqual(C.categorize(m), cat, m);
});
