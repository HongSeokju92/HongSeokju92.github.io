const test = require("node:test");
const assert = require("node:assert");
const P = require("../js/parser.js");

const NOW = new Date(2026, 11, 17, 14, 0); // 2026-12-17 14:00

function one(text) {
  const r = P.parse(text, NOW);
  assert.strictEqual(r.length, 1, "한 건이어야 함: " + JSON.stringify(r));
  return r[0];
}

const CASES = [
  ["신한 한 줄", "[Web발신]\n신한카드(1234)승인 홍*주 12,500원(일시불)12/17 12:30 스타벅스 누적1,234,567원",
    { card: "신한", amount: 12500, merchant: "스타벅스", date: "2026-12-17T12:30", type: "expense", cardNo: "1234" }],
  ["삼성 여러 줄", "[Web발신]\n삼성카드 승인 홍*주\n45,000원 일시불\n12/16 19:05 교촌치킨 역삼점\n누적1,234,567원",
    { card: "삼성", amount: 45000, merchant: "교촌치킨 역삼점", date: "2026-12-16T19:05" }],
  ["KB 여러 줄", "[Web발신]\nKB국민카드1234승인\n홍*주님\n8,900원 일시불\n12/15 08:12\nGS25 강남점\n누적512,300원",
    { card: "KB국민", amount: 8900, merchant: "GS25 강남점" }],
  ["현대 할부", "[Web발신]\n현대카드 M 승인\n홍*주\n1,290,000원 03개월\n12/10 15:20\n쿠팡\n누적 2,345,678원",
    { card: "현대", amount: 1290000, installment: 3, merchant: "쿠팡" }],
  ["롯데", "[Web발신]\n롯데카드 승인\n홍*주\n23,000원 일시불\n12/14 13:00\n동물병원\n누적123,456원",
    { card: "롯데", amount: 23000, merchant: "동물병원" }],
  ["하나 날짜 먼저", "[Web발신]\n하나(5678)홍*주님 12/13 21:40 일시불 17,000원 넷플릭스 누적300,000원",
    { card: "하나", amount: 17000, merchant: "넷플릭스", cardNo: "5678" }],
  ["우리", "[Web발신]\n우리(1111)승인\n홍*주님\n5,500원 일시불\n12/12 09:00\n메가MGC커피\n누적50,000원",
    { card: "우리", amount: 5500, merchant: "메가MGC커피" }],
  ["농협", "[Web발신]\nNH카드1*2*승인\n홍*주\n65,000원 일시불\n12/11 18:30\nSK주유소\n총누적1,000,000원",
    { card: "NH농협", amount: 65000, merchant: "SK주유소" }],
  ["BC 가맹점 앞", "[Web발신]\nBC카드(4321) 홍*주님 9,900원 승인 12/09 10:10 유튜브프리미엄",
    { card: "BC", amount: 9900, merchant: "유튜브프리미엄" }],
  ["승인취소", "[Web발신]\n신한카드(1234)승인취소 홍*주 12,500원(일시불)12/17 12:40 스타벅스",
    { type: "cancel", amount: 12500, merchant: "스타벅스" }],
  ["해외 USD", "[Web발신]\n신한카드(1234)해외승인 홍*주 USD 20.00 12/05 03:12 OPENAI *CHATGPT SUBSCR",
    { currency: "USD", fxAmount: 20, amount: 0, merchant: "OPENAI *CHATGPT SUBSCR" }],
  ["토스뱅크 체크카드 알림", "토스뱅크 체크카드\n12,500원 결제 | 스타벅스 역삼점", { card: "토스", amount: 12500, merchant: "스타벅스 역삼점", date: "2026-12-17T14:00" }],
  ["토스 '에서' 문장", "[토스] 스타벅스에서 12,500원 결제했어요", { merchant: "스타벅스", amount: 12500 }],
  ["토스페이 결제 완료", "토스페이 12,500원 결제 완료\n스타벅스", { merchant: "스타벅스", card: "토스" }],
  ["토스 내역 화면 글자", "스타벅스\n-12,500원\n12월 16일 오후 1:30 | 토스뱅크 체크카드", { merchant: "스타벅스", amount: 12500, date: "2026-12-16T13:30" }],
  ["입금", "12,500원 입금 | 홍길동", { type: "income", merchant: "홍길동" }],
  ["작년 날짜", "[Web발신]\n삼성카드 승인 홍*주\n10,000원 일시불\n12/25 10:00 다이소",
    { date: "2025-12-25T10:00" }],
  ["가맹점 이름에 카드사 이름", "[Web발신]\n신한카드(1234)승인 홍*주 52,000원(일시불)12/16 11:00 롯데마트 잠실점 누적1,000원",
    { card: "신한", merchant: "롯데마트 잠실점" }],
];

for (const [name, text, expect] of CASES) {
  test(name, () => {
    const r = one(text);
    for (const [k, v] of Object.entries(expect)) assert.strictEqual(r[k], v, `${k}: ${JSON.stringify(r)}`);
  });
}

test("여러 문자를 한 번에 붙여넣기", () => {
  const all = CASES.slice(0, 9).map((c) => c[1]).join("\n\n");
  const r = P.parse(all, NOW);
  assert.strictEqual(r.length, 9);
});

test("[Web발신] 없이 빈 줄 없이 이어 붙인 문자", () => {
  const txt = "삼성카드 승인 홍*주\n45,000원 일시불\n12/16 19:05 교촌치킨\n누적1,234원\n삼성카드 승인 홍*주\n3,000원 일시불\n12/16 20:05 CU\n누적1,237원";
  const r = P.parse(txt, NOW);
  assert.strictEqual(r.length, 2);
  assert.strictEqual(r[1].merchant, "CU");
});

test("광고 문자는 무시", () => {
  assert.strictEqual(P.parse("[Web발신]\n(광고) 신한카드 이벤트 안내 혜택을 확인하세요", NOW).length, 0);
});

test("같은 문자는 지문이 같음", () => {
  const a = one(CASES[0][1]), b = one(CASES[0][1]);
  assert.strictEqual(P.fingerprint(a), P.fingerprint(b));
});
