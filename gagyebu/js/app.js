// 문자 가계부 — 화면과 저장 (모든 데이터는 이 기기의 localStorage에만)
(function () {
  "use strict";
  const VERSION = "v0.1.2";
  const KEY = "gagyebu.v1";
  const P = window.SmsParser, C = window.Categorizer;
  const CAT = Object.fromEntries(C.CATEGORIES.map((c) => [c.id, c]));
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const won = (n) => Math.round(n).toLocaleString("ko-KR") + "원";

  // ── 저장 ──
  let db = load();
  function load() {
    try {
      const d = JSON.parse(localStorage.getItem(KEY) || "{}");
      return Object.assign({ txs: [], rules: {}, budget: 0, fx: { USD: 1450 }, subMarks: {}, lastBackup: null }, d);
    } catch (e) { return { txs: [], rules: {}, budget: 0, fx: { USD: 1450 }, subMarks: {}, lastBackup: null }; }
  }
  function save() { localStorage.setItem(KEY, JSON.stringify(db)); }
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  // 원화 금액 (해외 결제는 환율로 어림)
  function krw(t) {
    if (t.amount) return t.amount;
    if (t.fxAmount) return Math.round(t.fxAmount * ((db.fx && db.fx[t.currency]) || 1450));
    return 0;
  }

  // 지출 합계에 넣을지
  function counts(t) { return t.type === "expense" && !t.cancelled; }

  // 새로 읽은 건을 넣고, 취소 문자는 원래 결제와 짝지어 둘 다 빼기
  function addTxs(list) {
    const have = new Set(db.txs.map((t) => t.fp));
    let added = 0, dup = 0;
    for (const r of list) {
      const fp = r.fp || P.fingerprint(r);
      if (have.has(fp)) { dup++; continue; }
      have.add(fp);
      const t = Object.assign({ id: uid(), memo: "" }, r, { fp });
      if (!t.category) t.category = t.type === "income" ? "income" : C.categorize(t.merchant, db.rules);
      db.txs.push(t);
      added++;
    }
    matchCancels();
    db.txs.sort((a, b) => b.date.localeCompare(a.date));
    save();
    return { added, dup };
  }
  function matchCancels() {
    for (const c of db.txs) {
      if (c.type !== "cancel" || c.matched) continue;
      const k = C.merchantKey(c.merchant);
      const orig = db.txs
        .filter((t) => t.type === "expense" && !t.cancelled && krw(t) === krw(c) && C.merchantKey(t.merchant) === k && t.date <= c.date)
        .sort((a, b) => b.date.localeCompare(a.date))[0];
      if (orig) { orig.cancelled = true; c.matched = orig.id; }
    }
  }

  // ── 달 선택 ──
  let now = new Date();
  let ym = { y: now.getFullYear(), m: now.getMonth() };
  // 앱을 켜 둔 채 날이나 해가 바뀔 수 있어 오늘을 다시 읽습니다. 이번 달을 보고 있었으면 새 달로 따라갑니다.
  function refreshNow() {
    const t = new Date();
    if (ym.y === now.getFullYear() && ym.m === now.getMonth()) ym = { y: t.getFullYear(), m: t.getMonth() };
    now = t;
  }
  const onReturn = () => { if (!document.hidden) render(); };
  document.addEventListener("visibilitychange", onReturn);
  window.addEventListener("pageshow", onReturn);
  const ymKey = (y, m) => `${y}-${String(m + 1).padStart(2, "0")}`;
  function shiftMonth(d) {
    const x = new Date(ym.y, ym.m + d, 1);
    ym = { y: x.getFullYear(), m: x.getMonth() };
    render();
  }
  $("#prevMonth").onclick = () => shiftMonth(-1);
  $("#nextMonth").onclick = () => shiftMonth(1);

  function monthTxs(y, m) { const k = ymKey(y, m); return db.txs.filter((t) => t.date.startsWith(k)); }

  // ── 탭 ──
  function tab() { return (location.hash || "#home").slice(1); }
  window.addEventListener("hashchange", render);

  function render() {
    refreshNow();
    const cur = tab();
    for (const v of document.querySelectorAll(".view")) v.hidden = v.id !== "view-" + cur;
    if (!document.querySelector(".view:not([hidden])")) { $("#view-home").hidden = false; }
    for (const a of document.querySelectorAll(".tabs a")) a.classList.toggle("on", a.dataset.tab === cur || (cur === "" && a.dataset.tab === "home"));
    $("#monthLabel").textContent = `${ym.y}년 ${ym.m + 1}월`;
    $("#nextMonth").disabled = ym.y === now.getFullYear() && ym.m === now.getMonth();
    $(".top").hidden = cur === "settings" || cur === "subs";
    renderHome(); renderList(); renderSubs(); renderSettings();
  }

  // ── 홈 ──
  function renderHome() {
    const txs = monthTxs(ym.y, ym.m);
    const spent = txs.filter(counts).reduce((s, t) => s + krw(t), 0);
    $("#monthTotal").textContent = won(spent);
    const prev = new Date(ym.y, ym.m - 1, 1);
    const isThis = ym.y === now.getFullYear() && ym.m === now.getMonth();
    // 지난달 같은 날까지와 비교
    const cutDay = isThis ? now.getDate() : 31;
    const prevSpent = monthTxs(prev.getFullYear(), prev.getMonth()).filter((t) => counts(t) && +t.date.slice(8, 10) <= cutDay).reduce((s, t) => s + krw(t), 0);
    let cmp = "";
    if (prevSpent > 0) {
      const diff = spent - prevSpent;
      cmp = `지난달 ${isThis ? "같은 날까지" : ""}보다 ${won(Math.abs(diff))} ${diff >= 0 ? "더 썼어요" : "덜 썼어요"}`;
    } else cmp = txs.length ? `${txs.filter(counts).length}건` : "아직 기록이 없어요";
    $("#monthCompare").textContent = cmp;

    const bb = $("#budgetBox");
    if (db.budget > 0) {
      bb.hidden = false;
      const r = spent / db.budget;
      const fill = $("#budgetFill");
      fill.style.width = Math.min(100, r * 100) + "%";
      fill.classList.toggle("over", r > 1);
      let text = `예산 ${won(db.budget)} 중 ${Math.round(r * 100)}%`;
      if (isThis && r <= 1) {
        const last = new Date(ym.y, ym.m + 1, 0).getDate();
        const left = last - now.getDate() + 1;
        text += ` · 남은 ${left}일 하루 ${won((db.budget - spent) / left)}`;
      } else if (r > 1) text += ` · ${won(spent - db.budget)} 넘었어요`;
      $("#budgetText").textContent = text;
    } else bb.hidden = true;

    // 분류별
    const by = {};
    for (const t of txs.filter(counts)) by[t.category] = (by[t.category] || 0) + krw(t);
    const rows = Object.entries(by).sort((a, b) => b[1] - a[1]);
    const max = rows.length ? rows[0][1] : 1;
    $("#catCount").textContent = rows.length ? `${rows.length}개 분류` : "";
    $("#catList").innerHTML = rows.length ? rows.map(([id, amt]) => {
      const c = CAT[id] || CAT.etc;
      return `<button class="cat-row" data-cat="${id}">
        <span class="cat-emo" style="background:${c.color}22">${c.emoji}</span>
        <span class="cat-mid"><span class="cat-name">${c.name}<span class="pct">${Math.round(amt / spent * 100)}%</span></span>
        <span class="cat-bar"><span style="width:${amt / max * 100}%;background:${c.color}"></span></span></span>
        <span class="cat-amt">${won(amt)}</span></button>`;
    }).join("") : `<div class="empty">카드 문자를 붙여 넣으면 여기 분류별로 모여요.</div>`;
    for (const b of document.querySelectorAll(".cat-row")) b.onclick = () => { filterCat = b.dataset.cat; location.hash = "#list"; };

    // 구독 요약
    const subs = C.findSubscriptions(db.txs, now).filter((s) => !s.stale);
    const subSum = subs.reduce((s, x) => s + (x.monthly || Math.round((x.fxAmount || 0) * (db.fx.USD || 1450))), 0);
    $("#subMini").innerHTML = subs.length
      ? `<div class="mini-sub"><span>${subs.length}개 · 한 달</span><b>${won(subSum)}</b></div>
         <div class="mini-sub muted small"><span>1년이면</span><span>${won(subSum * 12)}</span></div>` +
        upcoming(subs)
      : `<div class="empty">정기 결제가 보이면 여기 모아 드려요.</div>`;

    // 최근
    $("#recentList").innerHTML = txs.length ? txs.slice(0, 5).map(txRow).join("") : `<div class="empty">이 달 기록이 없어요.</div>`;
    bindTxRows($("#recentList"));
  }
  function upcoming(subs) {
    const soon = subs.filter((s) => {
      const d = (new Date(s.nextDate) - now) / 86400000;
      return d >= -1 && d <= 7;
    });
    if (!soon.length) return "";
    return `<div class="mini-sub small"><span>📅 일주일 안에 ${soon.map((s) => esc(s.name)).join(", ")}</span></div>`;
  }

  function txRow(t) {
    const c = CAT[t.category] || CAT.etc;
    const d = t.date;
    const meta = [`${+d.slice(5, 7)}/${+d.slice(8, 10)} ${d.slice(11, 16)}`, t.card ? t.card + (t.cardNo ? "·" + t.cardNo : "") : "현금", t.installment ? `${t.installment}개월` : "", t.memo].filter(Boolean).join(" · ");
    let amt = t.type === "income" ? `+${won(krw(t))}` : t.type === "cancel" ? `−${won(krw(t))}` : won(krw(t));
    let sub = "";
    if (t.fxAmount) sub = `<small>${t.currency} ${t.fxAmount.toFixed(2)}${t.amount ? "" : " · 어림"}</small>`;
    if (t.type === "cancel") sub = `<small>취소</small>`;
    if (t.cancelled) sub = `<small>취소됨</small>`;
    return `<button class="tx ${t.cancelled ? "cancelled" : ""}" data-id="${t.id}">
      <span class="tx-ico" style="background:${c.color}22">${c.emoji}</span>
      <span class="tx-main"><div class="tx-name">${esc(t.merchant)}</div><div class="tx-meta">${esc(meta)}</div></span>
      <span class="tx-amt ${t.type === "income" ? "income" : ""}">${amt}${sub}</span></button>`;
  }
  function bindTxRows(el) { for (const b of el.querySelectorAll(".tx")) b.onclick = () => openEdit(b.dataset.id); }

  // ── 내역 ──
  let filterCat = "", query = "";
  $("#search").oninput = (e) => { query = e.target.value.trim(); renderList(); };
  function renderList() {
    let txs = monthTxs(ym.y, ym.m);
    const present = new Set(txs.map((t) => t.category));
    const chips = [["", "전체"]].concat(C.CATEGORIES.filter((c) => present.has(c.id)).map((c) => [c.id, `${c.emoji} ${c.name}`]));
    $("#filterChips").innerHTML = chips.map(([id, n]) => `<button class="chip ${filterCat === id ? "on" : ""}" data-f="${id}">${n}</button>`).join("");
    for (const b of document.querySelectorAll("#filterChips .chip")) b.onclick = () => { filterCat = b.dataset.f; renderList(); };
    if (filterCat) txs = txs.filter((t) => t.category === filterCat);
    if (query) { const q = query.toLowerCase(); txs = txs.filter((t) => (t.merchant + " " + (t.memo || "")).toLowerCase().includes(q)); }
    if (!txs.length) { $("#txList").innerHTML = `<div class="empty">내역이 없어요.</div>`; return; }
    const days = new Map();
    for (const t of txs) { const k = t.date.slice(0, 10); if (!days.has(k)) days.set(k, []); days.get(k).push(t); }
    const W = "일월화수목금토";
    let html = "";
    for (const [k, list] of days) {
      const d = new Date(k + "T00:00");
      const sum = list.filter(counts).reduce((s, t) => s + krw(t), 0);
      html += `<div class="day-head"><span>${d.getMonth() + 1}월 ${d.getDate()}일 (${W[d.getDay()]})</span><span>${sum ? won(sum) : ""}</span></div><div class="day-group">${list.map(txRow).join("")}</div>`;
    }
    $("#txList").innerHTML = html;
    bindTxRows($("#txList"));
  }

  // ── 구독 ──
  function renderSubs() {
    const subs = C.findSubscriptions(db.txs, now);
    const active = subs.filter((s) => !s.stale);
    const est = (s) => s.monthly || Math.round((s.fxAmount || 0) * (db.fx.USD || 1450));
    const total = active.reduce((a, s) => a + est(s), 0);
    $("#subTotal").textContent = won(total);
    const marked = active.filter((s) => db.subMarks[s.key]);
    $("#subYear").textContent = `1년이면 ${won(total * 12)}` + (marked.length ? ` · 해지 표시 ${marked.length}개 정리하면 1년 ${won(marked.reduce((a, s) => a + est(s), 0) * 12)} 아껴요` : "");
    subs.sort((a, b) => (db.subMarks[b.key] ? 1 : 0) - (db.subMarks[a.key] ? 1 : 0) || (a.stale - b.stale) || est(b) - est(a));
    $("#subList").innerHTML = subs.length ? subs.map((s) => {
      const amt = s.fxAmount && !s.amount ? `${s.currency} ${s.fxAmount.toFixed(2)}` : won(s.amount);
      const meta = s.stale ? `마지막 ${s.lastDate.slice(0, 10)} · 끊긴 것 같아요` : `${s.cycle === "yearly" ? "매년" : "매달"} · 다음 ${+s.nextDate.slice(5, 7)}/${+s.nextDate.slice(8, 10)} 예상 · ${s.card || ""} ${s.count}회`;
      return `<div class="sub ${db.subMarks[s.key] ? "cancel-mark" : ""} ${s.stale ? "stale" : ""}">
        <span class="sub-ico">${esc(s.name.slice(0, 1))}</span>
        <span><div class="sub-name">${esc(s.name)}</div><div class="sub-meta">${esc(meta)}</div></span>
        <span class="sub-right"><div class="sub-amt">${amt}</div><button class="sub-act ${db.subMarks[s.key] ? "on" : ""}" data-k="${esc(s.key)}">${db.subMarks[s.key] ? "해지할 것 ✓" : "해지할까?"}</button></span></div>`;
    }).join("") : `<div class="empty">아직 정기 결제가 안 보여요. 두 달 치 이상 문자를 넣으면 더 잘 찾아요.</div>`;
    for (const b of document.querySelectorAll(".sub-act")) b.onclick = () => { const k = b.dataset.k; if (db.subMarks[k]) delete db.subMarks[k]; else db.subMarks[k] = true; save(); renderSubs(); };
  }

  // ── 설정 ──
  function renderSettings() {
    $("#ver").textContent = VERSION;
    if (document.activeElement !== $("#budgetInput")) $("#budgetInput").value = db.budget ? db.budget.toLocaleString("ko-KR") : "";
    if (document.activeElement !== $("#fxInput")) $("#fxInput").value = db.fx.USD || "";
    const rules = Object.entries(db.rules);
    $("#ruleCount").textContent = rules.length ? `${rules.length}개` : "";
    $("#ruleList").innerHTML = rules.length ? rules.map(([k, c]) => `<div class="rule"><span>${esc(k)} → ${CAT[c] ? CAT[c].emoji + " " + CAT[c].name : c}</span><button data-k="${esc(k)}" aria-label="지우기">✕</button></div>`).join("") : `<div class="muted small">아직 없어요.</div>`;
    for (const b of document.querySelectorAll(".rule button")) b.onclick = () => { delete db.rules[b.dataset.k]; save(); renderSettings(); };
    $("#backupInfo").textContent = `기록 ${db.txs.length}건 · ` + (db.lastBackup ? `마지막 백업 ${db.lastBackup.slice(0, 10)}` : "아직 백업 안 함");
  }
  $("#budgetInput").onchange = (e) => { db.budget = parseInt(e.target.value.replace(/[^\d]/g, ""), 10) || 0; save(); render(); toast("예산을 저장했어요"); };
  $("#fxInput").onchange = (e) => { db.fx.USD = parseFloat(e.target.value) || 1450; save(); render(); };

  function download(name, text, type) {
    const blob = new Blob([text], { type });
    const file = new File([blob], name, { type });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      navigator.share({ files: [file], title: name }).catch(() => {});
    } else {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob); a.download = name; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    }
  }
  const stamp = () => new Date().toISOString().slice(0, 10).replace(/-/g, "");
  $("#exportJson").onclick = () => {
    db.lastBackup = new Date().toISOString(); save();
    download(`문자가계부_백업_${stamp()}.json`, JSON.stringify({ app: "gagyebu", version: VERSION, exported: db.lastBackup, txs: db.txs, rules: db.rules, budget: db.budget, subMarks: db.subMarks }), "application/json");
    renderSettings();
  };
  $("#exportCsv").onclick = () => {
    const head = ["날짜", "시간", "가게", "분류", "금액", "종류", "카드", "할부", "메모"];
    const rows = db.txs.map((t) => [t.date.slice(0, 10), t.date.slice(11, 16), t.merchant, (CAT[t.category] || CAT.etc).name, krw(t), t.cancelled ? "취소됨" : { expense: "지출", income: "수입", cancel: "취소" }[t.type], t.card, t.installment || "", t.memo || ""]);
    const csv = "\ufeff" + [head].concat(rows).map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\r\n");
    download(`문자가계부_${stamp()}.csv`, csv, "text/csv");
  };
  $("#importJson").onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    try {
      const d = JSON.parse(await f.text());
      if (!Array.isArray(d.txs)) throw new Error("형식");
      Object.assign(db.rules, d.rules || {});
      Object.assign(db.subMarks, d.subMarks || {});
      if (!db.budget && d.budget) db.budget = d.budget;
      const r = addTxs(d.txs.map((t) => Object.assign({}, t, { id: undefined, cancelled: false, matched: undefined })));
      toast(`${r.added}건 합쳤어요` + (r.dup ? ` (겹치는 ${r.dup}건은 뺐어요)` : ""));
      render();
    } catch (err) { toast("백업 파일을 읽지 못했어요"); }
    e.target.value = "";
  };
  $("#wipe").onclick = () => {
    if (!confirm("모든 기록을 지울까요? 백업 파일이 없으면 되돌릴 수 없어요.")) return;
    db = load(); db.txs = []; db.rules = {}; db.subMarks = {}; save(); render(); toast("모두 지웠어요");
  };
  $("#loadDemo").onclick = () => {
    const r = addTxs(P.parse(window.Demo.demoSms(now), now));
    toast(`예시 ${r.added}건을 넣었어요`); location.hash = "#home"; render();
  };

  // ── 시트 공통 ──
  function openSheet(id) { $(id).hidden = false; document.body.style.overflow = "hidden"; }
  function closeSheet(el) { el.hidden = true; document.body.style.overflow = ""; }
  for (const s of document.querySelectorAll(".sheet")) {
    s.addEventListener("click", (e) => { if (e.target === s || e.target.closest("[data-close]")) closeSheet(s); });
  }

  // ── 붙여넣기 ──
  let parsed = [];
  $("#openPaste").onclick = () => { $("#pasteText").value = ""; parsed = []; renderPreview(); openSheet("#pasteSheet"); setTimeout(() => $("#pasteText").focus(), 250); };
  $("#clipBtn").onclick = async () => {
    try {
      const t = await navigator.clipboard.readText();
      $("#pasteText").value = t; onPasteChange();
    } catch (e) { toast("붙여넣기 권한이 없어요. 아래 칸을 길게 눌러 붙여 넣어 주세요"); $("#pasteText").focus(); }
  };
  $("#pasteText").addEventListener("input", onPasteChange);
  function onPasteChange() {
    refreshNow();
    const have = new Set(db.txs.map((t) => t.fp));
    parsed = P.parse($("#pasteText").value, now).map((r) => {
      const fp = P.fingerprint(r);
      return Object.assign(r, { fp, dup: have.has(fp), category: r.type === "income" ? "income" : C.categorize(r.merchant, db.rules) });
    });
    renderPreview();
  }
  const catOptions = (sel) => C.CATEGORIES.map((c) => `<option value="${c.id}" ${c.id === sel ? "selected" : ""}>${c.emoji} ${c.name}</option>`).join("");
  function renderPreview() {
    const fresh = parsed.filter((p) => !p.dup);
    $("#saveParsed").disabled = !fresh.length;
    $("#saveParsed").textContent = fresh.length ? `${fresh.length}건 저장` : "저장";
    if (!$("#pasteText").value.trim()) { $("#preview").innerHTML = ""; return; }
    const skipped = P.countNotPayments($("#pasteText").value);
    const skipNote = skipped ? `<div class="pv-head">결제가 아닌 문자 ${skipped}건(대금 안내·인증번호·광고)은 뺐어요</div>` : "";
    if (!parsed.length) { $("#preview").innerHTML = skipNote || `<div class="empty">결제 문자를 찾지 못했어요. 금액(…원)이 들어 있는 카드 승인 문자인지 확인해 주세요.</div>`; return; }
    $("#preview").innerHTML = `<div class="pv-head">${parsed.length}건 읽었어요${parsed.length - fresh.length ? ` · 이미 있는 ${parsed.length - fresh.length}건은 빼요` : ""}</div>` + skipNote +
      parsed.map((p, i) => {
        const amt = p.amount ? won(p.amount) : `${p.currency} ${p.fxAmount}`;
        const tags = [p.type === "cancel" ? `<span class="pv-tag warn">취소</span>` : "", p.installment ? `<span class="pv-tag">${p.installment}개월</span>` : "", p.fxAmount ? `<span class="pv-tag">해외 · 약 ${won(krw(p))}</span>` : "", p.dup ? `<span class="pv-tag">이미 있음</span>` : "", p.merchant === "(가맹점 모름)" ? `<span class="pv-tag warn">가게 이름 확인</span>` : ""].join("");
        return `<div class="pv ${p.dup ? "dup" : ""}"><span class="pv-name">${esc(p.merchant)}</span><span class="pv-amt">${amt}</span>
          <span class="pv-meta">${p.date.replace("T", " ")} · ${esc(p.card || "카드")}</span>
          <span class="pv-cat"><select data-i="${i}" ${p.dup ? "disabled" : ""}>${catOptions(p.category)}</select>${tags}</span></div>`;
      }).join("");
    for (const s of document.querySelectorAll("#preview select")) s.onchange = () => {
      const p = parsed[+s.dataset.i]; p.category = s.value;
      db.rules[C.merchantKey(p.merchant)] = s.value; save();
    };
  }
  $("#saveParsed").onclick = () => {
    const r = addTxs(parsed.filter((p) => !p.dup).map((p) => { const x = Object.assign({}, p); delete x.dup; return x; }));
    closeSheet($("#pasteSheet"));
    toast(`${r.added}건 저장했어요`);
    render();
  };

  // ── 편집 ──
  let editing = null, eCat = "etc";
  function openEdit(id) {
    refreshNow();
    editing = id ? db.txs.find((t) => t.id === id) : null;
    const t = editing || { merchant: "", amount: 0, date: new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 16), type: "expense", card: "", category: "food", memo: "" };
    $("#editTitle").textContent = editing ? "내역 고치기" : "직접 입력";
    $("#eMerchant").value = t.merchant;
    $("#eAmount").value = krw(t) ? krw(t).toLocaleString("ko-KR") : "";
    $("#eDate").value = t.date;
    $("#eType").value = t.type;
    $("#eCard").value = t.card || "";
    $("#eMemo").value = t.memo || "";
    $("#eRaw").textContent = t.raw || "";
    $("#eRawBox").hidden = !t.raw;
    $("#eDelete").hidden = !editing;
    eCat = t.category || "etc";
    renderECats();
    openSheet("#editSheet");
  }
  function renderECats() {
    $("#eCats").innerHTML = C.CATEGORIES.map((c) => `<button type="button" class="chip ${c.id === eCat ? "cat-on" : ""}" style="${c.id === eCat ? `background:${c.color}` : ""}" data-c="${c.id}">${c.emoji} ${c.name}</button>`).join("");
    for (const b of document.querySelectorAll("#eCats .chip")) b.onclick = () => { eCat = b.dataset.c; renderECats(); };
  }
  $("#addManual").onclick = () => openEdit(null);
  $("#eSave").onclick = () => {
    const merchant = $("#eMerchant").value.trim() || "(이름 없음)";
    const amount = parseInt($("#eAmount").value.replace(/[^\d]/g, ""), 10) || 0;
    const fields = { merchant, amount, date: $("#eDate").value || now.toISOString().slice(0, 16), type: $("#eType").value, card: $("#eCard").value.trim(), memo: $("#eMemo").value.trim(), category: eCat };
    if (editing) {
      if (amount && editing.fxAmount && amount !== krw(editing)) editing.amount = amount; // 해외 결제 원화 확정
      Object.assign(editing, fields);
    } else {
      addTxs([Object.assign({ currency: "KRW", fxAmount: null, cardNo: "", installment: 0, raw: "" }, fields, { fp: "manual|" + uid() })]);
    }
    if ($("#eRemember").checked) {
      db.rules[C.merchantKey(merchant)] = eCat;
      // 같은 가게의 다른 기록도 같이 바꾸기
      const k = C.merchantKey(merchant);
      for (const t of db.txs) if (C.merchantKey(t.merchant) === k && t.type !== "income") t.category = eCat;
    }
    db.txs.sort((a, b) => b.date.localeCompare(a.date));
    save(); closeSheet($("#editSheet")); render(); toast("저장했어요");
  };
  $("#eDelete").onclick = () => {
    if (!editing || !confirm("이 기록을 지울까요?")) return;
    if (editing.matched) { const o = db.txs.find((t) => t.id === editing.matched); if (o) o.cancelled = false; }
    db.txs = db.txs.filter((t) => t !== editing);
    save(); closeSheet($("#editSheet")); render(); toast("지웠어요");
  };

  // ── 알림 ──
  let toastTimer;
  function toast(msg) { const t = $("#toast"); t.textContent = msg; t.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => (t.hidden = true), 2600); }

  // 테스트·미리보기용: ?demo=1
  if (new URLSearchParams(location.search).has("demo") && !db.txs.length) addTxs(P.parse(window.Demo.demoSms(now), now));

  render();
  if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});
})();
