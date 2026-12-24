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

// ── 결제가 아닌 문자 ──
const NOT_PAYMENTS = {
  "카드 대금 안내": "[Web발신]\n삼성카드 12월 결제금액 1,234,567원 결제일 12/25",
  "이용대금 명세서": "[Web발신]\n[신한카드] 홍*주님 12월 이용대금 명세서 청구금액 523,400원 결제일 12/25",
  "출금 예정 안내": "[Web발신]\n[KB국민카드] 12/25 결제예정금액 300,000원이 국민은행에서 출금예정입니다",
  "인증번호": "[Web발신]\n[KB국민카드] 결제 인증번호 123456 결제금액 30,000원 쿠팡",
  "금액이 있는 광고": "[Web발신]\n(광고)신한카드 5만원 이상 결제시 5,000원 할인 12/31까지\n무료수신거부 080-000-0000",
};
for (const [name, text] of Object.entries(NOT_PAYMENTS)) {
  test("결제로 읽지 않음: " + name, () => {
    assert.deepStrictEqual(P.parse(text, NOW), []);
    assert.strictEqual(P.countNotPayments(text), 1);
  });
}

const STILL_PAYMENTS = {
  "승인 문자 끝의 결제예정금액": ["[Web발신]\n롯데카드 승인\n홍*주\n23,000원 일시불\n12/14 13:00\n동물병원\n12월 결제예정금액 123,456원", 23000, "동물병원"],
  "결제금액이라고 적힌 완료 알림": ["[카카오페이] 결제완료\n결제금액 5,000원\n씨유 강남점", 5000, "씨유 강남점"],
};
for (const [name, [text, amount, merchant]] of Object.entries(STILL_PAYMENTS)) {
  test("결제로 읽음: " + name, () => {
    const r = one(text);
    assert.strictEqual(r.amount, amount);
    assert.strictEqual(r.merchant, merchant);
    assert.strictEqual(P.countNotPayments(text), 0);
  });
}

// ── 못 읽던 형식 ──
test("하나카드: 가게 이름이 금액 앞에 옴", () => {
  const r = one("[Web발신]\n하나카드(1*2*) 홍*주님 12/13 20:10 교촌치킨 23,000원 일시불 승인 누적 100,000원");
  assert.deepStrictEqual([r.card, r.amount, r.merchant, r.date], ["하나", 23000, "교촌치킨", "2026-12-13T20:10"]);
});
test("'원'이 없는 입금 문자", () => {
  const r = one("[Web발신]\n신한12/16 09:00\n110-***-123456\n입금 3,000,000\n잔액 4,000,000\n급여");
  assert.deepStrictEqual([r.type, r.amount, r.merchant, r.date], ["income", 3000000, "급여", "2026-12-16T09:00"]);
});
test("'원'이 없는 자동이체 문자", () => {
  const r = one("[Web발신]\nKB 12/16 10:00\n123456**789\n관리비\n자동이체출금\n150,000\n잔액1,000,000");
  assert.deepStrictEqual([r.type, r.amount, r.merchant], ["expense", 150000, "관리비"]);
});
test("'원'이 없고 잔액만 있으면 읽지 않음", () => {
  assert.strictEqual(P.parse("[Web발신]\nKB 12/16 10:00\n출금 불가 안내\n잔액 1,000,000", NOW).length, 0);
});
test("가게 이름이 없는 문자에서 사람 이름을 가게로 쓰지 않음", () => {
  assert.strictEqual(one("[Web발신]\n신한카드(1234)승인 12/16 12:30 홍*주님 10,000원 일시불 누적20,000원").merchant, "(가맹점 모름)");
});
