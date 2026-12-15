/* 실습 과제 */
(function () {
  "use strict";
  const A = window.__optics;
  const $ = (s) => document.querySelector(s);

  const LESSONS = [
    {
      title: "조리개를 조이면 생기는 일",
      goal: "F값과 피사계심도 · 밝기 · 회절의 관계",
      cfg: { f: 25, N: 2.8, wd: 200, dz: 1.5, light: 100 },
      steps: [
        "지금 물체가 초점에서 1.5mm 떨어져 있어요. 이미지와 확대 창이 흐린지 보세요.",
        "조리개 F값을 2.8 → 5.6 → 11 로 조여 보세요. '물체 위치의 흐림(px)'이 줄고 피사계심도가 늘어나요.",
        "동시에 '신호 레벨'이 한 스톱마다 절반씩 줄어드는 것도 확인하세요.",
        "F22 까지 조이면 이번에는 회절(에어리 원반)이 커져서 다시 흐려져요.",
      ],
      summary: "피사계심도는 F값에 거의 비례해 깊어지지만 밝기는 F값의 제곱에 반비례해 줄고, 너무 조이면 회절이 해상도를 깎아요. 보통 '회절 한계 F값' 근처가 가장 선명해요.",
    },
    {
      title: "작은 픽셀과 회절 한계",
      goal: "고화소 센서에서 F값을 함부로 조이면 안 되는 이유",
      cfg: { sensor: "imx540", w: 5328, h: 4608, pitch: 2.74, lens: "1.2", f: 50, N: 2.8, mod: 200, wd: 300, light: 150 },
      steps: [
        "24.5MP · 2.74µm 센서예요. 오른쪽 '회절' 칸에서 회절 한계 F값을 확인하세요.",
        "F값을 5.6, 11, 16 으로 올리며 확대 창과 '밝기 단면' 그래프의 막대 대비가 떨어지는 걸 보세요.",
        "조명 파장을 청색 470nm 로 바꾸면 에어리 원반이 작아져서 대비가 조금 살아나요.",
        "'실제로 구분되는 최소 크기'의 한계 요인이 픽셀 → 회절로 바뀌는 지점을 찾아보세요.",
      ],
      summary: "에어리 원반 지름 2.44·λ·N이 픽셀 2개보다 커지면 센서 화소를 늘린 의미가 없어져요. 픽셀이 작을수록 밝은(작은 F값) 고해상도 렌즈가 필요해요.",
    },
    {
      title: "익스텐션 튜브로 가까이 찍기",
      goal: "최단 촬영거리, 익스텐션, 작업 F값",
      cfg: { f: 25, N: 4, wd: 60, ext: 0, mod: 100 },
      steps: [
        "작동거리 60mm 는 이 렌즈의 최단 촬영거리(100mm)보다 가까워서 초점이 안 맞아요. 경고 문구를 읽어 보세요.",
        "익스텐션 칩에서 10mm 를 눌러 보세요. 초점이 맞고 배율이 커져요.",
        "'작업 F값'이 N(1+m) 로 커져서 같은 조명에서도 어두워지는 걸 확인하세요.",
        "광선 경로 그림에서 주황색 익스텐션 구간이 상거리를 늘리는 모습을 보세요.",
      ],
      summary: "익스텐션은 상거리를 늘려 더 가까이 초점을 맞추게 해 주지만, 먼 곳에는 초점이 안 맞게 되고 작업 F값이 커져 어두워지고 회절도 커져요.",
    },
    {
      title: "센서와 렌즈 포맷이 안 맞을 때",
      goal: "이미지 서클과 비네팅",
      cfg: { sensor: "imx304", w: 4096, h: 3000, pitch: 3.45, lens: "2/3", f: 16, N: 4, wd: 400, mod: 100 },
      steps: [
        "1.1\" 센서에 2/3\" 렌즈를 단 상태예요. 이미지 모서리가 까맣게 잘린 걸 보세요.",
        "렌즈 포맷을 1.1\" 로 바꾸면 모서리가 살아나요.",
        "다시 2/3\" 로 두고 작동거리를 줄이거나 익스텐션을 넣어 보세요. 이미지 서클이 v/f 배로 커져 비네팅이 줄어요.",
      ],
      summary: "렌즈 이미지 서클은 센서 대각선 이상이어야 해요. 접사(익스텐션)로 쓰면 이미지 서클이 커지지만, 무한대 기준 사양으로 고르는 게 안전해요.",
    },
    {
      title: "움직이는 물체와 모션 블러",
      goal: "노출 시간 · 조명 · 게인의 균형",
      cfg: { f: 25, N: 4, wd: 200, speed: 500, exposureUs: 1000, light: 100 },
      steps: [
        "컨베이어가 500mm/s 로 움직여요. 1000µs 노출이면 몇 픽셀 끌리는지 '모션 블러'를 보세요.",
        "노출을 50µs 로 줄이면 끌림은 1픽셀 남짓으로 줄지만 이미지가 어두워져요.",
        "게인을 올려 밝게 하면 노이즈가 커지고 SNR 은 그대로예요.",
        "대신 조명 세기를 올려 보세요 (스트로브 과구동). 밝기와 SNR 이 함께 좋아져요.",
      ],
      summary: "끌림 = 속도 × 노출 ÷ 해상도. 1픽셀 이하로 줄이려면 노출을 줄이고 그만큼 빛을 늘려야 해요. 게인은 빛을 대신하지 못해요.",
    },
    {
      title: "치수 측정에는 왜 텔레센트릭일까",
      goal: "원근 오차와 텔레센트릭 렌즈",
      cfg: { f: 25, N: 8, wd: 150, dz: 0, light: 400 },
      steps: [
        "일반 25mm 렌즈예요. '높이 1mm 변화 시 크기 오차'를 확인하세요 (약 1/WD).",
        "구성 비교에서 'A에 저장'을 누르세요.",
        "렌즈 종류를 '물체측 텔레센트릭'으로 바꾸고 배율 0.25× 를 고르세요. 크기 오차가 0% 가 돼요.",
        "'B에 저장'을 눌러 두 구성의 시야 · 피사계심도 · 밝기를 비교하세요. 광선 그림에서 평행한 주광선도 보세요.",
      ],
      summary: "일반 렌즈는 물체가 가까워지면 크게 보여서 높이 편차가 치수 오차가 돼요. 텔레센트릭은 이 오차가 없지만 렌즈가 시야보다 커야 하고 작동거리가 고정이에요.",
    },
  ];

  const done = new Set(JSON.parse(localStorage.getItem("opticslab.lessons.v1") || "[]"));
  function render() {
    $("#learn-list").innerHTML = LESSONS.map((l, i) => `<div class="lesson${done.has(i) ? " is-done" : ""}">
      <div class="lesson__no">과제 ${i + 1}${done.has(i) ? " · 완료 ✓" : ""}</div>
      <h3>${l.title}</h3><p>${l.goal}</p>
      <button class="btn-p" data-lesson="${i}">시뮬레이터에서 해 보기</button></div>`).join("");
    $("#learn-list").querySelectorAll("[data-lesson]").forEach((b) => b.addEventListener("click", () => start(+b.dataset.lesson)));
  }
  function start(i) {
    const l = LESSONS[i];
    A.apply({ ...A.DEFAULTS, ...l.cfg });
    A.showTab("sim");
    const g = $("#guide");
    g.hidden = false;
    g.innerHTML = `<div class="guide__head"><h2>과제 ${i + 1}. ${l.title}</h2><span><button class="btn-s" id="guide-done">완료</button> <button class="btn-s" id="guide-close">닫기</button></span></div>
      <ol>${l.steps.map((s) => `<li>${s}</li>`).join("")}</ol>
      <details><summary>핵심 정리 보기</summary><p>${l.summary}</p></details>`;
    $("#guide-close").addEventListener("click", () => { g.hidden = true; });
    $("#guide-done").addEventListener("click", () => {
      done.add(i); localStorage.setItem("opticslab.lessons.v1", JSON.stringify([...done])); render();
      g.hidden = true; A.toast("과제 완료!");
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  render();
})();
