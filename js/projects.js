// ─────────────────────────────────────────────
//  프로젝트 목록 — 새 프로젝트는 아래 배열에 객체 하나만 추가하면
//  메인 카드와 상세 페이지(project.html?id=<id>)가 자동으로 생깁니다.
//  이미지·파일은 projects/<id>/ 폴더에 넣으세요.
//
//  필드 설명
//    id         : 주소에 쓰는 영문 이름 (projects/<id>/ 폴더 이름과 같게)
//    name       : 프로젝트 이름
//    tagline    : 한 줄 소개 (카드에 표시)
//    category   : site.js 의 categories 키 (app / tool / game / web ...)
//    status     : "운영 중" · "개발 중" · "준비 중" 등 자유 문구
//    version    : 선택
//    date       : 시작한 달 "YYYY-MM" (정렬 기준, 최신이 위)
//    icon       : 아이콘 이미지 경로 (선택)
//    accent     : 카드 강조색 (선택)
//    tech       : 사용 기술 태그
//    summary    : 상세 페이지 첫 문단
//    highlights : 핵심 특징 [{ title, text }]
//    sections   : 자유 섹션 [{ title, text | list | image, caption }]
//    links      : 버튼 [{ label, url }] (다운로드·저장소 등)
//    featured   : true 면 메인 상단 큰 카드
//    private    : true 면 '비공개' 표시, 상세 페이지에 링크·자세한 내용 대신 안내 문구
//    hidden     : true 면 사이트에 아예 안 나옴 (단, 저장소가 공개라 파일 안 글은 보임)
// ─────────────────────────────────────────────
window.PROJECTS = [
  {
    id: "remotedesk",
    name: "RemoteDesk",
    tagline: "허용 목록에 등록된 PC끼리만 연결되는 원격 제어 프로그램",
    category: "app",
    status: "개발 중",
    version: "v0.2.0",
    date: "2026-12",
    icon: "projects/remotedesk/logo.svg",
    accent: "#3b6cf6",
    featured: true,
    tech: ["C#", ".NET 8", "WinForms", "TLS 1.3", "ECDSA P-256", "NSIS"],
    summary:
      "팀뷰어처럼 다른 PC의 화면을 보고 마우스·키보드로 제어하지만, 서로의 허용 목록에 등록된 PC끼리만 연결됩니다. " +
      "PC마다 고유한 기기 키를 만들고, 그 지문으로 양쪽이 서로를 확인한 뒤에만 화면을 주고받습니다. " +
      "외부망에서는 직접 만든 중계 서버를 거치지만, 암호화는 두 PC 사이에서 끝나기 때문에 중계 서버도 내용을 볼 수 없습니다.",
    highlights: [
      { title: "기기 키 = 신원", text: "처음 실행할 때 PC마다 ECDSA P-256 인증서를 만들고, SHA-256 지문을 기기 ID로 씁니다. 개인키는 Windows DPAPI로 암호화되어 PC 밖으로 나가지 않습니다." },
      { title: "허용 목록 + 양방향 TLS", text: "연결 코드를 서로 교환해 등록합니다. 지문 검사가 TLS 핸드셰이크 안에서 일어나서, 목록에 없는 기기는 화면 한 장도 받기 전에 끊깁니다." },
      { title: "내용을 못 보는 중계 서버", text: "중계 서버는 암호화된 바이트만 넘깁니다. 남의 ID로 대기해도 지문 검증에서 걸리고, 중계 키로 모르는 사람의 사용도 막습니다." },
      { title: "기본값은 안전하게", text: "원격 접속 받기는 기본 꺼짐, 접속마다 확인 창, 동시에 한 세션만, 제어 중 경고 표시와 즉시 끊기 버튼." },
    ],
    sections: [
      {
        title: "연결 구조",
        image: "projects/remotedesk/architecture.svg",
        caption: "TLS는 두 PC 사이에서 끝나고, 중계 서버는 암호화된 바이트만 전달합니다.",
      },
      {
        title: "구성",
        list: [
          "RemoteDesk.App — Windows 앱. 접속 받기와 접속하기를 앱 하나로 처리",
          "RemoteDesk.Relay — 중계 서버 (Windows · Linux 콘솔, TCP 47900)",
          "RemoteDesk.Core — 기기 키, 허용 목록, 보안 연결, 프로토콜, 중계 로직",
          "RemoteDesk.Tests — 보안 · 중계 · 세션 자동 테스트",
          "설치 프로그램 — .NET 런타임 포함, 방화벽 규칙은 개인 네트워크에만",
        ],
      },
      {
        title: "다음 단계",
        list: [
          "변경된 부분만 보내는 화면 전송",
          "트레이 상주 · 자동 시작",
          "클립보드 · 파일 전송, 여러 모니터",
        ],
      },
    ],
    links: [
      // 저장소나 다운로드를 공개하면 여기에 추가하세요.
      // { label: "GitHub 저장소", url: "https://github.com/HongSeokju92/RemoteDesk" },
      { label: "설치 파일 받기 (Windows, v0.3.13)", url: "remotedesk/download/RemoteDesk-Setup-0.3.13.exe" },
    ],
  },

  {
    id: "dangol",
    name: "단골장부",
    tagline: "부모님 미용실을 위해 만들고, 어느 작은 가게든 쓸 수 있게 넓힌 회원·방문·매출 관리 프로그램",
    category: "app",
    status: "가게에서 사용 중",
    version: "v2.1.0",
    date: "2026-10",
    icon: "projects/dangol/logo.svg",
    accent: "#e0763a",
    tech: ["C#", ".NET 10", "WPF", "WPF-UI", "SQLite", "Dapper", "xUnit", "Inno Setup"],
    summary:
      "어머니가 미용실에서 쓰던 회원 관리 프로그램의 소스가 사라져, 같은 데이터를 그대로 이어 쓰는 새 프로그램을 만들었습니다. " +
      "1년 반 동안 쌓인 회원 · 방문 · 매출 기록을 한 건도 빠짐없이 옮겼는지 자동으로 대조한 뒤 바꿨고, " +
      "지금은 업종을 고르면 카페 · 학원 · 네일샵 · 세탁소처럼 다른 가게도 자기 말로 쓸 수 있습니다.",
    highlights: [
      { title: "옛 데이터를 한 건도 잃지 않게", text: "옛 프로그램 DB를 새 구조로 옮긴 뒤 회원 수 · 방문 수 · 월별 매출 · 회원별 도장 수까지 14가지를 원본과 대조해 검증표를 남깁니다. 하나라도 다르면 바꾸지 않습니다." },
      { title: "업종을 고르면 말이 바뀐다", text: "구조(회원 · 방문 · 메뉴 · 도장 혜택)는 그대로 두고 화면의 말만 바꿉니다. 미용실은 회원 · 시술 · 무료 커트, 카페는 단골 · 주문 · 무료 음료, 학원은 수강생 · 수업 · 무료 수업. 조사(을/를, 이/가)도 받침에 맞춰 붙입니다." },
      { title: "어르신도 쓰기 쉽게", text: "이름이나 전화 뒷자리로 손님을 찾고, 메뉴 버튼을 눌러 담고, 저장 한 번. 글씨 크기를 세 단계로 키울 수 있고, 무료 혜택 도장이 화면에 바로 보입니다." },
      { title: "데이터는 가게 PC에, 안전하게", text: "켤 때 · 끌 때 자동 백업, 오래된 백업은 달마다 하나씩 정리, USB로 내보내기와 되살리기. 엑셀용 CSV로 방문 · 매출 기록을 뽑아 장부 정리에 씁니다." },
    ],
    sections: [
      {
        title: "오늘 접수 — 카페로 쓸 때",
        image: "projects/dangol/cafe-today.png",
        caption: "손님을 찾아 고르고 메뉴를 눌러 담은 뒤 저장. 업종을 '카페'로 고르면 회원은 '단골', 무료 커트는 '무료 음료'가 됩니다. (시연용 가짜 데이터)",
      },
      {
        title: "통계 — 미용실로 쓸 때",
        image: "projects/dangol/salon-stats.png",
        caption: "월별 매출 · 방문 · 회원 수 · 무료 커트 횟수와 메뉴별 매출. (시연용 가짜 데이터)",
      },
      {
        title: "수강생 관리 — 학원으로 쓸 때",
        image: "projects/dangol/academy-members.png",
        caption: "학원에서는 '방문' 대신 '출석', 메뉴 대신 '수업'으로 보입니다. (시연용 가짜 데이터)",
      },
      {
        title: "설정 — 업종과 부르는 말",
        image: "projects/dangol/cafe-settings.png",
        caption: "업종을 고르고, 필요하면 말을 하나씩 우리 가게 말로 바꿉니다. 기록 · 메뉴 · 도장은 그대로입니다.",
      },
      {
        title: "업종 8가지",
        list: [
          "미용실 — 회원 · 시술 · 제품 · 무료 커트",
          "네일 · 뷰티샵 / 피부 · 마사지샵 / 반려동물 미용",
          "카페 — 단골 · 주문 · 상품 · 무료 음료",
          "학원 · 교습소 — 수강생 · 수업 · 출석 · 무료 수업",
          "세탁 · 수선집, 그리고 말을 직접 정하는 '우리 가게'",
          "업종마다 기본 메뉴와 입력 예시가 들어 있고, 고른 뒤에도 말을 하나씩 바꿀 수 있습니다",
        ],
      },
      {
        title: "구성",
        list: [
          "HairSalon.Core — 모델 · 규칙 · SQLite 저장소 · 백업 · 옛 DB 가져오기와 검증 · 업종 프로필 (화면 없음)",
          "HairSalon.App — WPF 화면 (오늘 접수 · 회원 · 메뉴 · 기록 · 통계 · 설정), MVVM",
          "HairSalon.Tests — 저장소 · 가져오기 · 업종 · 화면 모델 자동 테스트 (손님 데이터는 모두 지어낸 것)",
          "설치 파일 — .NET 런타임을 함께 담아 가게 PC에 따로 설치할 것이 없음",
        ],
      },
      {
        title: "개인정보",
        text: "손님 데이터 · 백업 · 검증표는 저장소에 올라가지 않게 막아 두었고, 이 페이지의 화면은 모두 시연 모드(--demo)가 만든 가짜 손님입니다.",
      },
    ],
    links: [],
  },

  {
    id: "pixelme",
    name: "PixelMe",
    tagline: "사진 한 장으로 도트 캐릭터를 만들어 카톡 프로필 · 움직이는 이모티콘 · 스티커 같은 굿즈 이미지로 받는 웹앱",
    category: "web",
    status: "운영 중",
    version: "v2.0",
    date: "2026-12",
    icon: "projects/pixelme/icon.svg",
    accent: "#7c4dff",
    tech: ["JavaScript", "Canvas", "ONNX Runtime Web", "k-means", "GIF 인코더"],
    summary:
      "내 사진이나 반려동물 사진을 넣으면 배경을 지우고 도트 캐릭터로 바꾼 뒤, 가만히 · 앞뒤 걷기 · 옆 걷기 · 점프 동작까지 만들어 줍니다. " +
      "만든 캐릭터는 카톡 프로필 사진, 문구를 바꿀 수 있는 움직이는 이모티콘 16종, 칼선 스티커 · A4 스티커 시트 · 아크릴 키링 · 폰 배경화면 같은 인쇄용 이미지, 게임용 스프라이트 시트로 바로 받을 수 있습니다. " +
      "모든 처리가 브라우저 안에서 끝나서 사진이 서버로 올라가지 않습니다. 기획부터 개발·테스트까지 혼자 만들었습니다.",
    highlights: [
      { title: "사진은 기기 안에서만", text: "AI 배경 지우기 모델도 브라우저에서 돌립니다. 모델은 처음 한 번만 받고, 사진은 어디에도 보내지 않습니다." },
      { title: "도트답게 줄이기", text: "눈·입 같은 어두운 선을 살리는 축소를 하고, k-means로 색 수를 줄인 뒤 외딴 점과 구멍을 정리하고 외곽선을 더합니다. 머리를 키우는 귀여운 비율도 고를 수 있습니다." },
      { title: "그림 한 장으로 걷기", text: "몸통 · 두 팔 · 두 다리로 나눠 다리 들기 · 앞뒤로 벌리기 · 팔 흔들기 · 몸통 눌림을 조합해 걷기와 점프를 만듭니다. 뒷모습은 얼굴을 머리카락으로 덮어 만들고, 반려동물 옆모습은 앞다리·뒷다리로 나눠 걷습니다." },
      { title: "카톡 이모티콘 규격", text: "360×360 움직이는 GIF와 멈춘 PNG 16종을 ZIP 하나로 받습니다. 문구는 도트 한글 글꼴(갈무리)로 넣고, 폰에서는 공유 창으로 카톡에 바로 보냅니다." },
      { title: "인쇄용 굿즈", text: "흰 테두리를 두른 칼선 스티커, 집에서 뽑는 A4 스티커 시트, 원형 · 둥근 사각 아크릴 키링을 300dpi로 만듭니다." },
      { title: "게임에도", text: "모든 칸 크기가 같은 스프라이트 시트와 Aseprite 형식 JSON이라 Phaser에서 코드 두 줄로 쓰고, Godot·Unity에서도 칸 크기로 잘라 씁니다." },
    ],
    sections: [
      { title: "이모티콘", image: "projects/pixelme/emotes-example.png", caption: "예시 캐릭터로 만든 이모티콘 (실제로는 움직이는 GIF)" },
      { title: "만들어지는 동작", image: "projects/pixelme/sheet-example.png", caption: "예시 사진으로 만든 시트 (위부터 가만히, 정면 걷기, 뒤로 걷기, 오른쪽 걷기, 왼쪽 걷기, 점프)" },
      { title: "그 밖의 기능", list: ["게임보이 · PICO-8 · Sweetie 16 같은 레트로 색 모음", "칸 단위 도트 편집 (연필 · 지우개 · 스포이드 · 되돌리기)", "방향키로 직접 움직여 보는 미리보기", "설정은 브라우저에 기억, 파일을 더블클릭해 열어도 동작"] },
    ],
    links: [
      { label: "바로 써 보기", url: "pixelme/" },
    ],
  },

  {
    id: "pulja",
    name: "풀자",
    tagline: "다툰 두 사람이 각자 따로 쓰면, AI가 각자에게 화해 방법을 제안하는 앱",
    category: "app",
    status: "개발 중",
    private: true,
    date: "2026-10",
    icon: "projects/pulja/icon.svg",
    accent: "#c8693f",
    tech: ["Flutter", "Firebase", "Python", "Claude API"],
    summary:
      "연인이나 친구와 다툰 뒤 두 사람이 각자 따로 상황을 적으면, AI가 사람마다 다른 추가 질문을 하고 " +
      "각자에게 맞는 화해 방법을 제안합니다. 기획부터 개발·테스트까지 혼자 만들고 있는 앱입니다.",
    highlights: [
      { title: "상대 글은 비공개", text: "내가 쓴 이야기는 상대에게 보이지 않고, 진행 상황만 표시됩니다." },
      { title: "판결하지 않기", text: "누가 옳은지 가리지 않고, 각자에게 다가갈 방법을 제안합니다." },
      { title: "안전이 먼저", text: "위험 신호가 보이면 화해 대신 안전 안내를 먼저 보여 줍니다." },
    ],
    sections: [],
    links: [],
  },

  {
    id: "opticslab",
    name: "비전 광학 시뮬레이터",
    tagline: "광학계 시뮬레이션, 목표에서 카메라·렌즈를 고르는 역설계, 조명 비교, 실습까지 되는 머신비전 광학 웹 툴",
    category: "web",
    status: "개발 중",
    version: "v1.0",
    date: "2026-12",
    icon: "projects/opticslab/icon.svg",
    accent: "#0ea5c6",
    tech: ["JavaScript", "Canvas", "기하광학", "반사 모델"],
    summary:
      "머신비전 광학계를 공부하고 1차 설계를 해 보려고 만든 웹 툴입니다. 네 가지 화면이 있습니다. " +
      "시뮬레이터에서는 센서, 렌즈(일반·텔레센트릭), 조리개, 작동거리, 익스텐션 튜브, 노출을 바꾸면 시야·µm/px·피사계심도·회절·비네팅·밝기·원근 오차가 계산되고 시험 차트 이미지가 실제로 흐려지고 어두워집니다. " +
      "역설계에서는 시야와 찾을 결함 크기를 넣으면 카메라·렌즈·작동거리·조리개·노출·조명을 이유와 함께 추천합니다. " +
      "조명 실험실에서는 같은 대상을 조명 7종으로 비춘 모습과 결함별 검출 대비를 비교하고, 실습에서는 과제를 따라 하며 원리를 익힙니다. 설치 없이 브라우저에서 바로 열립니다.",
    highlights: [
      { title: "보이는 계산", text: "카메라가 볼 이미지를 그립니다. 디포커스·회절·모션 블러, 비네팅, 샷 노이즈가 반영되고, 1:1 픽셀 확대 창과 밝기 단면 그래프로 막대 대비를 눈으로 확인합니다. 구성 A/B를 저장해 나란히 비교할 수 있습니다." },
      { title: "목표에서 구성으로", text: "결함 크기와 시야로 필요한 해상도와 픽셀 수를 구하고, 센서마다 렌즈·작동거리·익스텐션·F값(피사계심도와 회절 사이)·노출(모션 블러 1px 이하)을 골라 상위 3개를 추천합니다. 치수 측정이나 깊은 심도가 필요하면 텔레센트릭 대안도 냅니다." },
      { title: "조명 비교", text: "높이와 재질을 가진 대상 5종(광택 금속, 무광 사출, 투명체, 각인, 곡면 캔)을 반사 모델로 렌더링해 동축·링·저각·돔·동축+돔·바·백라이트의 차이와 결함별 검출 대비 점수를 보여 줍니다." },
      { title: "검증된 공식", text: "얇은 렌즈, 작업 F값 N(1+m), 정확한 피사계심도 식, 텔레센트릭 심도 2cN/m², 역설계 결과, 조명 반사 특성을 자동 테스트 24개로 확인했습니다." },
    ],
    sections: [
      { title: "시뮬레이터", image: "projects/opticslab/screen.png", caption: "왼쪽 슬라이더를 움직이면 이미지, 밝기 단면, 광선 경로, 계산값이 함께 바뀝니다." },
      { title: "역설계", image: "projects/opticslab/design.png", caption: "목표를 넣으면 필요한 성능과 추천 구성, 그 이유를 보여 주고 시뮬레이터로 바로 넘길 수 있습니다." },
      { title: "조명 실험실", image: "projects/opticslab/lab.png", caption: "같은 대상을 조명 7종으로 비춘 모습과 결함별 검출 대비를 비교합니다." },
      { title: "실습", image: "projects/opticslab/learn.png", caption: "과제 6개를 따라 하며 조리개·회절·익스텐션·비네팅·모션 블러·텔레센트릭을 직접 확인합니다." },
    ],
    links: [{ label: "바로 실행", url: "tools/optics/" }],
  },

  // ── 새 프로젝트 예시 (주석을 풀고 채우면 바로 나타납니다) ──
  // {
  //   id: "pixel-game",
  //   name: "픽셀 게임",
  //   tagline: "직접 그린 픽셀 아트로 만든 게임",
  //   category: "game",
  //   status: "준비 중",
  //   date: "2027-01",
  //   icon: "projects/pixel-game/icon.png",
  //   accent: "#e0663a",
  //   tech: ["JavaScript", "Canvas"],
  //   summary: "…",
  //   highlights: [],
  //   sections: [],
  //   links: [{ label: "플레이하기", url: "projects/pixel-game/play/index.html" }],
  // },
];
