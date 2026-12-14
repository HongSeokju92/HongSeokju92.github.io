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
      // { label: "설치 파일 받기", url: "https://github.com/HongSeokju92/RemoteDesk/releases/latest" },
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
