// 예시 데이터: 최근 3달 치 카드 문자를 만들어 파서로 그대로 읽어 들입니다.
(function (root) {
  "use strict";
  function pad(n) { return String(n).padStart(2, "0"); }
  function won(n) { return n.toLocaleString("en-US") + "원"; }

  function demoSms(now) {
    now = now || new Date();
    const out = [];
    let acc = 300000;
    const fmt = {
      shinhan: (d, amt, m) => `[Web발신]\n신한카드(1234)승인 홍*동 ${won(amt)}(일시불)${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())} ${m} 누적${won(acc += amt)}`,
      samsung: (d, amt, m) => `[Web발신]\n삼성카드 승인 홍*동\n${won(amt)} 일시불\n${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())} ${m}\n누적${won(acc += amt)}`,
      kb: (d, amt, m) => `[Web발신]\nKB국민카드5678승인\n홍*동님\n${won(amt)} 일시불\n${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}\n${m}\n누적${won(acc += amt)}`,
    };
    const daily = [
      ["스타벅스 역삼점", 5600, "shinhan"], ["메가MGC커피", 2000, "kb"], ["GS25 강남점", 4300, "kb"],
      ["김밥천국", 8500, "samsung"], ["카카오T택시", 12400, "shinhan"], ["배달의민족", 27000, "samsung"],
      ["CU 역삼점", 3200, "kb"], ["본죽 역삼점", 11000, "shinhan"], ["교촌치킨", 23000, "samsung"],
    ];
    const weekly = [["이마트 성수점", 87000, "samsung"], ["쿠팡", 34500, "shinhan"], ["SK주유소", 70000, "kb"]];
    const monthly = [
      [13, "넷플릭스", 17000, "shinhan"], [3, "유튜브프리미엄", 14900, "kb"], [20, "쿠팡와우", 7890, "shinhan"],
      [5, "필라테스 바른몸", 150000, "samsung"], [25, "SKT 통신요금", 65000, "kb"], [10, "멜론", 10900, "samsung"],
    ];
    const once = [[-8, "행복동물병원", 45000, "samsung"], [-20, "어바웃펫", 52000, "shinhan"], [-35, "올리브영 강남", 31000, "kb"], [-50, "CGV 용산", 30000, "shinhan"], [-4, "연세내과의원", 8000, "kb"]];

    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const start = new Date(now.getFullYear(), now.getMonth() - 2, 1);
    for (let d = new Date(start); d <= now; d.setDate(d.getDate() + 1)) {
      const n = 1 + Math.floor(rnd() * 3);
      for (let i = 0; i < n; i++) {
        const [m, base, card] = daily[Math.floor(rnd() * daily.length)];
        const t = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 8 + Math.floor(rnd() * 13), Math.floor(rnd() * 60));
        if (t > now) continue;
        out.push(fmt[card](t, Math.round(base * (0.8 + rnd() * 0.5) / 100) * 100, m));
      }
      if (d.getDay() === 6) {
        const [m, base, card] = weekly[Math.floor(rnd() * weekly.length)];
        const t = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 15, 10);
        if (t <= now) out.push(fmt[card](t, Math.round(base * (0.7 + rnd() * 0.6) / 100) * 100, m));
      }
      for (const [day, m, amt, card] of monthly) {
        if (d.getDate() === day) {
          const t = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 4, 12);
          if (t <= now) out.push(fmt[card](t, amt, m));
        }
      }
    }
    for (const [off, m, amt, card] of once) {
      const t = new Date(now.getTime() + off * 86400000); t.setHours(11, 30);
      out.push(fmt[card](t, amt, m));
    }
    // 해외 결제 1건, 취소 1건
    const t1 = new Date(now.getTime() - 12 * 86400000);
    out.push(`[Web발신]\n신한카드(1234)해외승인 홍*동 USD 20.00 ${pad(t1.getMonth() + 1)}/${pad(t1.getDate())} 03:12 OPENAI *CHATGPT SUBSCR`);
    const t2 = new Date(now.getTime() - 2 * 86400000);
    out.push(`[Web발신]\n삼성카드 승인 홍*동\n59,000원 일시불\n${pad(t2.getMonth() + 1)}/${pad(t2.getDate())} 14:00 유니클로 강남점\n누적1,000원`);
    out.push(`[Web발신]\n삼성카드 승인취소 홍*동\n59,000원 일시불\n${pad(t2.getMonth() + 1)}/${pad(t2.getDate())} 18:20 유니클로 강남점`);
    return out.join("\n\n");
  }

  const api = { demoSms };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Demo = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
