// ─────────────────────────────────────────────
//  PixelMe · AI 배경 지우기 (브라우저 안에서 실행)
//  @imgly/background-removal (AGPL-3.0) 을 처음 쓸 때만 불러옵니다.
//  AI 모델(약 40MB)은 imgly CDN에서 한 번 받아 브라우저에 저장되고,
//  사진은 서버로 보내지 않고 이 기기 안에서만 처리합니다.
// ─────────────────────────────────────────────
// 일반 <script> 로 불러와서 파일을 더블클릭해 연(file://) 경우에도 동작합니다.
const LIB_SRC = "vendor/background-removal-1.7.0.min.js";

let lib = null;
function loadLib() {
  if (window.PixelMeBG) return Promise.resolve(window.PixelMeBG);
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = LIB_SRC;
    s.onload = () => (window.PixelMeBG ? resolve(window.PixelMeBG) : reject(new Error("AI 모듈을 못 불러왔어요")));
    s.onerror = () => reject(new Error("AI 모듈 파일을 못 찾았어요"));
    document.head.appendChild(s);
  });
}

export async function aiRemoveBackground(blob, onProgress) {
  if (!lib) lib = await loadLib();
  const config = {
    model: "isnet_quint8",
    output: { format: "image/png" },
    progress: (key, current, total) => onProgress && onProgress(key, current, total),
  };
  // 테스트용: 모델 위치를 바꿀 때만 씀
  if (window.PIXELME_BG_PUBLIC_PATH) config.publicPath = window.PIXELME_BG_PUBLIC_PATH;
  return lib.removeBackground(blob, config);
}
