// 카드·은행 문자 파서 — 붙여 넣은 글에서 결제 건을 뽑아냅니다.
// 서버 없이 기기 안에서만 동작합니다.
(function (root) {
  "use strict";

  // 카드사·은행 이름 (긴 이름 먼저)
  const ISSUERS = [
    ["KB국민", /KB\s?국민|국민카드|KB카드|KB체크/],
    ["신한", /신한/],
    ["삼성", /삼성/],
    ["현대", /현대카드|현대/],
    ["롯데", /롯데/],
    ["하나", /하나/],
    ["우리", /우리/],
    ["NH농협", /NH|농협/],
    ["BC", /BC|비씨/],
    ["씨티", /씨티|시티/],
    ["카카오뱅크", /카카오뱅크|카뱅/],
    ["토스", /토스/],
    ["IBK기업", /IBK|기업/],
    ["SC제일", /SC제일|제일/],
    ["케이뱅크", /케이뱅크|K뱅크/],
    ["수협", /수협/],
    ["광주", /광주/],
    ["전북", /전북/],
    ["제주", /제주카드|제주은행/],
  ];

  const FX = { USD: "$", EUR: "€", JPY: "¥", GBP: "£", CNY: "元" };

  // 여러 문자를 한 번에 붙여 넣었을 때 문자별로 나눕니다.
  function splitMessages(text) {
    const t = String(text || "").replace(/\r\n?/g, "\n").replace(/\u00a0/g, " ");
    let parts;
    if (/\[Web발신\]|\[국외발신\]|\[국제발신\]/.test(t)) {
      parts = t.split(/\[(?:Web|국외|국제)발신\]/);
    } else {
      // 빈 줄로 나누되, 한 문자가 여러 줄인 경우를 위해 금액이 있는 덩어리만 남깁니다.
      parts = t.split(/\n\s*\n/);
    }
    // 메시지 앱에서 통째로 복사하면 빈 줄 없이 이어질 수 있어 '승인' 줄 기준으로 한 번 더 나눕니다.
    const out = [];
    for (const p of parts) {
      const lines = p.split("\n");
      let cur = [];
      let curHasAmount = false;
      for (const line of lines) {
        const startsNew = /(카드|체크).{0,12}(승인|취소)|^\s*(?:\S{1,6})\(\d{2,4}\)/.test(line) && curHasAmount;
        if (startsNew) { out.push(cur.join("\n")); cur = []; curHasAmount = false; }
        cur.push(line);
        if (/[\d,]+\s*원|(USD|EUR|JPY|GBP|CNY)\s*[\d.,]+/.test(line)) curHasAmount = true;
      }
      if (cur.length) out.push(cur.join("\n"));
    }
    return out.map((s) => s.trim()).filter((s) => s.length > 0);
  }

  function findIssuer(msg) {
    // 문자 앞부분(첫 40자)에서 찾아야 가맹점 이름(예: 롯데마트)과 헷갈리지 않습니다.
    const head = msg.slice(0, 40);
    for (const [name, re] of ISSUERS) if (re.test(head)) return name;
    return "";
  }

  function toInt(s) { return parseInt(String(s).replace(/[^\d]/g, ""), 10) || 0; }

  // 날짜에 연도가 없으므로 오늘 기준으로 가장 가까운 과거 연도를 붙입니다.
  function resolveDate(mm, dd, hh, mi, now) {
    const y = now.getFullYear();
    let d = new Date(y, mm - 1, dd, hh, mi);
    if (d.getTime() - now.getTime() > 2 * 86400000) d = new Date(y - 1, mm - 1, dd, hh, mi);
    return d;
  }

  function pad(n) { return String(n).padStart(2, "0"); }
  function isoLocal(d) {
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  const STOP = /(누적|총누적|잔액|잔여한도|가용한도|사용가능|결제예정|이용한도|\d{1,2}월\s*결제|문의|www\.|https?:)/;

  function stripVerbs(s) {
    return s.replace(/승인취소|승인|취소|사용|일시불|해외|결제(했어요|완료|됨|되었습니다)?|완료|입금(됐어요|되었습니다)?|출금(됐어요|되었습니다)?|\|/g, " ");
  }

  function cleanMerchant(s) {
    return s
      .replace(/^[\s,.:/|·-]+|[\s,.:/|·-]+$/g, "")
      .replace(/\s{2,}/g, " ")
      .trim();
  }

  // 금액이 있어도 결제가 아닌 문자: 인증번호, 광고, 카드 대금 안내, 출금 예정 안내
  function isNotPayment(msg) {
    if (/인증\s*(?:번호|코드)|본인\s*확인/.test(msg)) return true;
    if (/\(\s*광고\s*\)|무료\s*(?:수신)?\s*거부/.test(msg)) return true;
    // 승인 문자 끝에도 '결제예정금액'이 붙으므로 승인 문자는 건드리지 않습니다.
    if (/승인|일시불/.test(msg)) return false;
    if (/(?:이용|카드|결제)\s*대금|청구\s*금액|명세서|\d{1,2}월\s*결제\s*금액/.test(msg)) return true;
    return /(?:결제|출금|납부|이체)\s*예정|결제일/.test(msg) && !/결제\s*(?:했|완료|됨|되었)/.test(msg);
  }
  const hasAmount = (msg) => /[\d,]+\s*원|\d{1,3}(?:,\d{3})+/.test(msg);

  // 붙여 넣은 글에서 결제가 아니라서 뺀 문자 수 (화면에 알려 주는 용도)
  function countNotPayments(text) {
    return splitMessages(text).filter((m) => hasAmount(m) && isNotPayment(m)).length;
  }

  function parseOne(msg, now) {
    const raw = msg.trim();
    const flat = raw.replace(/\s*\n\s*/g, "\n");
    if (isNotPayment(flat)) return null;

    const isCancel = /취소/.test(flat) && !/취소\s*가능/.test(flat);
    const isApproval = /승인|결제|사용|일시불|할부|체크/.test(flat);
    const isWithdraw = /출금|이체|자동이체/.test(flat) && !isApproval;
    const isDeposit = /입금/.test(flat) && !/출금/.test(flat) && !isApproval;
    if (!isCancel && !isApproval && !isWithdraw && !isDeposit) return null;

    // 금액: 원화 우선, 없으면 외화
    let amount = 0, currency = "KRW", fxAmount = null, amountEnd = -1, amountStart = -1;
    const wonRe = /(-?[\d]{1,3}(?:,\d{3})+|-?\d+)\s*원/g;
    let m;
    while ((m = wonRe.exec(flat))) {
      const before = flat.slice(Math.max(0, m.index - 6), m.index);
      if (/누적|잔액|한도|가능/.test(before)) continue;
      amount = toInt(m[1]); amountStart = m.index; amountEnd = m.index + m[0].length;
      break;
    }
    // 은행 입출금 문자는 '원' 없이 '입금 3,000,000'이나 금액만 있는 줄로 오기도 합니다.
    if (!amount && (isDeposit || isWithdraw)) {
      const bare = /(?:입금|출금|이체)\s*(\d{1,3}(?:,\d{3})+)(?![\d,])/.exec(flat) || /^(\d{1,3}(?:,\d{3})+)$/m.exec(flat);
      if (bare) {
        amount = toInt(bare[1]);
        amountEnd = bare.index + bare[0].length; amountStart = amountEnd - bare[1].length;
      }
    }
    if (!amount) {
      const fx = /(USD|EUR|JPY|GBP|CNY|US\$|\$)\s*([\d,]+(?:\.\d+)?)/.exec(flat) || /([\d,]+(?:\.\d+)?)\s*(USD|EUR|JPY|GBP|CNY)/.exec(flat);
      if (fx) {
        const cur = /[A-Z]{3}/.test(fx[1]) ? fx[1] : (fx[2] && /[A-Z]{3}/.test(fx[2]) ? fx[2] : "USD");
        const num = /[A-Z$]/.test(fx[1]) ? fx[2] : fx[1];
        currency = cur === "US$" ? "USD" : cur;
        fxAmount = parseFloat(num.replace(/,/g, ""));
        amountStart = fx.index; amountEnd = fx.index + fx[0].length;
      }
    }
    if (!amount && fxAmount == null) return null;

    // 날짜·시간
    const dt = /(\d{1,2})[/.-](\d{1,2})\s*(?:\(\S\))?\s*(\d{1,2}):(\d{2})/.exec(flat) ||
      /(\d{1,2})월\s*(\d{1,2})일\s*(?:\(\S\))?\s*(?:오후|오전)?\s*(\d{1,2}):(\d{2})/.exec(flat);
    const dOnly = dt ? null : (/(\d{1,2})[/.-](\d{1,2})(?!\d)/.exec(flat) || /(\d{1,2})월\s*(\d{1,2})일/.exec(flat));
    let when;
    if (dt) {
      let hh = +dt[3];
      if (/오후\s*\d{1,2}:/.test(flat) && hh < 12) hh += 12;
      when = resolveDate(+dt[1], +dt[2], hh, +dt[4], now);
    }
    else if (dOnly) when = resolveDate(+dOnly[1], +dOnly[2], 12, 0, now);
    else when = new Date(now.getTime());

    // 할부
    let installment = 0;
    const inst = /(\d{1,2})\s*개월/.exec(flat);
    if (inst && !/일시불/.test(flat)) installment = +inst[1];

    // 가맹점: 날짜·금액·할부 표시 뒤에 오는 글자 중 '누적·잔액' 앞까지
    const marks = [];
    if (dt) marks.push(dt.index + dt[0].length);
    else if (dOnly) marks.push(dOnly.index + dOnly[0].length);
    if (amountEnd >= 0) marks.push(amountEnd);
    const instMark = /(일시불|\d{1,2}\s*개월(?:\s*할부)?|할부)/.exec(flat);
    if (instMark) marks.push(instMark.index + instMark[0].length);
    const after = Math.max(...marks);
    let tail = flat.slice(after);
    // 은행 문자는 잔액 줄 뒤에 보낸 사람이 오기도 해서 잔액 줄만 지웁니다.
    if (isDeposit || isWithdraw) tail = tail.replace(/잔액\s*[\d,]+\s*원?/g, "");
    const stop = STOP.exec(tail);
    if (stop) tail = tail.slice(0, stop.index);
    // 줄 단위로 첫 번째 의미 있는 줄
    let merchant = "";
    for (const line of tail.split("\n")) {
      if (/토스뱅크|체크카드|신용카드|토스페이|^\s*\S*카드\s*$/.test(line) && !/에서/.test(line)) continue;
      const c = cleanMerchant(stripVerbs(line));
      if (c && !/^\d+$/.test(c)) { merchant = c; break; }
    }
    // '스타벅스에서 12,500원 결제했어요' 형식
    const eseo = /([^\n\]]+?)에서\s*[\d,]+\s*원/.exec(flat);
    if (eseo) merchant = cleanMerchant(eseo[1].replace(/^\s*\[[^\]]*\]\s*/, ""));
    // 날짜와 금액 사이에 오는 형식(예: '12/13 20:10 교촌치킨 23,000원 일시불')
    const dateMark = dt || dOnly;
    if (!merchant && dateMark && amountStart > dateMark.index) {
      const between = flat.slice(dateMark.index + dateMark[0].length, amountStart).split("\n");
      for (let i = between.length - 1; i >= 0; i--) {
        const c = cleanMerchant(stripVerbs(between[i]).replace(/전자금융|자동이체|이체|\d{1,2}\s*개월|할부|\S*카드\S*|[가-힣]{1,2}\*[가-힣]?님?/g, " "));
        if (c && !/^[\d*-]+$/.test(c)) { merchant = c; break; }
      }
    }
    // 가맹점이 금액 앞에 오는 형식(예: '스타벅스 12,500원 승인')
    if (!merchant) {
      const firstStop = Math.min(...[dt ? dt.index : Infinity, amountStart >= 0 ? amountStart : Infinity]);
      const head = flat.slice(0, firstStop === Infinity ? 0 : firstStop).split("\n");
      for (let i = head.length - 1; i >= 0; i--) {
        const c = cleanMerchant(
          head[i]
            .replace(/\S*카드\S*|\S*체크\S*|\(\d{2,4}\)|\d{4}|[가-힣A-Za-z]\*[가-힣A-Za-z]+님?|[가-힣]{1,2}\*[가-힣]?님?/g, " ")
            .replace(/승인취소|승인|취소|사용|일시불|해외|님|토스뱅크|토스페이|\[[^\]]*\]/g, " ")
        );
        if (c && c.length >= 2) { merchant = c; break; }
      }
    }
    merchant = merchant.replace(/\s*(?:\(주\)|㈜)\s*/g, "").trim();

    const card = findIssuer(flat);
    const cardNo = (/\((\d{3,4})\)/.exec(flat) || /카드\s?(\d{4})/.exec(flat) || /([\d*]{4})승인/.exec(flat) || [])[1] || "";

    let type = "expense";
    if (isDeposit) type = "income";
    if (isCancel) type = "cancel";

    return {
      date: isoLocal(when),
      amount: currency === "KRW" ? amount : 0,
      currency,
      fxAmount,
      merchant: merchant || "(가맹점 모름)",
      card,
      cardNo,
      installment,
      type,
      raw,
    };
  }

  function parse(text, now) {
    now = now || new Date();
    const res = [];
    for (const msg of splitMessages(text)) {
      const r = parseOne(msg, now);
      if (r) res.push(r);
    }
    return res;
  }

  // 같은 문자를 두 번 붙여 넣어도 한 번만 저장되게 하는 지문
  function fingerprint(t) {
    return [t.date, t.type, t.amount, t.fxAmount || "", t.card, t.merchant].join("|");
  }

  const api = { parse, parseOne, splitMessages, countNotPayments, fingerprint, FX };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.SmsParser = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
