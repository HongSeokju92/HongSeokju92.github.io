(function () {
  "use strict";
  const S = window.SITE;
  const P = (window.PROJECTS || []).filter((p) => !p.hidden).slice().sort((a, b) => (b.date || "").localeCompare(a.date || ""));

  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const $ = (sel) => document.querySelector(sel);
  const catName = (c) => (S.categories && S.categories[c]) || c || "";
  const isExternal = (u) => /^https?:/i.test(u);

  // ── 공통: 테마 전환 ──
  const root = document.documentElement;
  const saved = localStorage.getItem("theme");
  if (saved) root.dataset.theme = saved;
  document.addEventListener("click", (e) => {
    if (!e.target.closest("[data-theme-toggle]")) return;
    const cur = root.dataset.theme || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
    const next = cur === "dark" ? "light" : "dark";
    root.dataset.theme = next;
    localStorage.setItem("theme", next);
  });

  // ── 공통: 헤더·푸터 이름 ──
  document.querySelectorAll("[data-site-name]").forEach((el) => (el.textContent = S.name));
  const foot = $("#footer-text");
  if (foot) foot.textContent = `© ${new Date().getFullYear()} ${S.nameEn || S.name}`;

  const iconHtml = (p, cls) =>
    p.icon
      ? `<img class="${cls}" src="${esc(p.icon)}" alt="" loading="lazy">`
      : `<span class="${cls} icon-fallback" style="--accent:${esc(p.accent || "#6b7280")}">${esc((p.name || "?")[0])}</span>`;

  const tags = (list) => (list || []).map((t) => `<span class="tag">${esc(t)}</span>`).join("");

  function card(p) {
    return `
      <a class="card${p.featured ? " card--featured" : ""}" href="project.html?id=${encodeURIComponent(p.id)}" style="--accent:${esc(p.accent || "var(--brand)")}" data-cat="${esc(p.category)}">
        <div class="card__top">
          ${iconHtml(p, "card__icon")}
          <div class="card__meta">
            <span class="pill">${esc(catName(p.category))}</span>
            ${p.private ? `<span class="lock">비공개</span>` : ""}
            ${p.status ? `<span class="status">${esc(p.status)}</span>` : ""}
          </div>
        </div>
        <h3 class="card__title">${esc(p.name)} ${p.version ? `<small>${esc(p.version)}</small>` : ""}</h3>
        <p class="card__tagline">${esc(p.tagline)}</p>
        ${p.featured && p.highlights ? `<ul class="card__points">${p.highlights.slice(0, 3).map((h) => `<li>${esc(h.title)}</li>`).join("")}</ul>` : ""}
        <div class="tags">${tags(p.tech)}</div>
        <span class="card__more">자세히 보기 →</span>
      </a>`;
  }

  // ── 메인 페이지 ──
  function renderHome() {
    $("#hero-name").textContent = S.name;
    $("#hero-role").textContent = S.role;
    $("#hero-intro").textContent = S.intro;
    $("#hero-links").innerHTML = (S.links || [])
      .map((l) => `<a class="btn btn--ghost" href="${esc(l.url)}"${isExternal(l.url) ? ' target="_blank" rel="noopener"' : ""}>${esc(l.label)}</a>`)
      .join("");
    $("#stat-count").textContent = P.length;

    const used = [...new Set(P.map((p) => p.category))];
    const filters = $("#filters");
    filters.innerHTML =
      `<button class="chip is-active" data-filter="all">전체 <b>${P.length}</b></button>` +
      used.map((c) => `<button class="chip" data-filter="${esc(c)}">${esc(catName(c))} <b>${P.filter((p) => p.category === c).length}</b></button>`).join("");
    if (used.length < 2) filters.hidden = true;

    const grid = $("#grid");
    const draw = (f) => {
      const list = f === "all" ? P : P.filter((p) => p.category === f);
      grid.innerHTML = list.length ? list.map(card).join("") : `<p class="empty">아직 프로젝트가 없습니다.</p>`;
    };
    filters.addEventListener("click", (e) => {
      const b = e.target.closest("[data-filter]");
      if (!b) return;
      filters.querySelectorAll(".chip").forEach((x) => x.classList.toggle("is-active", x === b));
      draw(b.dataset.filter);
    });
    draw("all");
  }

  // ── 상세 페이지 ──
  function renderProject() {
    const id = new URLSearchParams(location.search).get("id");
    const p = P.find((x) => x.id === id);
    const main = $("#project");
    if (!p) {
      main.innerHTML = `<div class="notfound"><h1>프로젝트를 찾을 수 없습니다</h1><a class="btn" href="index.html">목록으로</a></div>`;
      return;
    }
    document.title = `${p.name} · ${S.name}`;
    root.style.setProperty("--accent", p.accent || "var(--brand)");

    const idx = P.indexOf(p);
    const prev = P[idx - 1], next = P[idx + 1];

    const section = (s) => {
      let body = "";
      if (s.text) body += `<p>${esc(s.text)}</p>`;
      if (s.list) body += `<ul class="list">${s.list.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>`;
      if (s.image) body += `<figure class="figure"><img src="${esc(s.image)}" alt="${esc(s.title)}" loading="lazy">${s.caption ? `<figcaption>${esc(s.caption)}</figcaption>` : ""}</figure>`;
      return `<section class="block">${s.title ? `<h2>${esc(s.title)}</h2>` : ""}${body}</section>`;
    };

    main.innerHTML = `
      <a class="back" href="index.html">← 전체 프로젝트</a>
      <header class="phead">
        ${iconHtml(p, "phead__icon")}
        <div>
          <div class="phead__meta">
            <span class="pill">${esc(catName(p.category))}</span>
            ${p.private ? `<span class="lock">비공개</span>` : ""}
            ${p.status ? `<span class="status">${esc(p.status)}</span>` : ""}
            ${p.version ? `<span class="muted">${esc(p.version)}</span>` : ""}
            ${p.date ? `<span class="muted">· ${esc(p.date.replace("-", "."))} 시작</span>` : ""}
          </div>
          <h1>${esc(p.name)}</h1>
          <p class="phead__tagline">${esc(p.tagline)}</p>
          <div class="tags">${tags(p.tech)}</div>
          ${(p.links || []).length ? `<div class="phead__links">${p.links.map((l, i) => `<a class="btn${i ? " btn--ghost" : ""}" href="${esc(l.url)}"${isExternal(l.url) ? ' target="_blank" rel="noopener"' : ""}>${esc(l.label)}</a>`).join("")}</div>` : ""}
        </div>
      </header>
      ${p.summary ? `<p class="lead">${esc(p.summary)}</p>` : ""}
      ${(p.highlights || []).length ? `<section class="block"><h2>핵심 특징</h2><div class="hl">${p.highlights.map((h, i) => `<div class="hl__item"><span class="hl__num">${String(i + 1).padStart(2, "0")}</span><h3>${esc(h.title)}</h3><p>${esc(h.text)}</p></div>`).join("")}</div></section>` : ""}
      ${(p.sections || []).map(section).join("")}
      ${p.private ? `<p class="notice">아직 비공개로 개발 중인 프로젝트라 화면과 자세한 내용은 공개하지 않았습니다.</p>` : ""}
      <nav class="pager">
        ${prev ? `<a href="project.html?id=${encodeURIComponent(prev.id)}"><small>이전</small>${esc(prev.name)}</a>` : "<span></span>"}
        ${next ? `<a class="pager__next" href="project.html?id=${encodeURIComponent(next.id)}"><small>다음</small>${esc(next.name)}</a>` : "<span></span>"}
      </nav>`;
  }

  if ($("#grid")) renderHome();
  if ($("#project")) renderProject();
})();
