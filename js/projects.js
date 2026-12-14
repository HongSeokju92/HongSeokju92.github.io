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
    id: "lucky-spin",
    name: "럭키 스핀 서바이버",
    tagline: "레벨이 오를 때마다 슬롯을 돌려 무기를 얻는 10분 서바이벌 픽셀 게임",
    category: "game",
    status: "개발 중",
    version: "프로토타입",
    date: "2026-12",
    icon: "projects/lucky-spin/icon.svg",
    accent: "#e0663a",
    tech: ["JavaScript", "HTML5 Canvas", "Web Audio", "픽셀 아트"],
    summary:
      "몰려드는 적을 피해 움직이기만 하면 공격은 자동으로 나갑니다. 레벨이 오를 때마다 슬롯머신 세 칸을 직접 멈춰 무기를 얻고, " +
      "같은 그림이 맞을수록 더 크게 강해집니다. 10분을 버티면 승리. 라이브러리 없이 HTML5 Canvas 하나로, " +
      "도트 그림과 효과음까지 기획부터 개발·테스트를 혼자 만든 첫 게임입니다. 브라우저에서 바로 할 수 있어요 (PC는 키보드, 폰은 화면 드래그).",
    highlights: [
      { title: "레벨 업 = 슬롯", text: "그림 1개는 +1, 2개는 +2, 3개는 잭팟(+3과 주변 적 큰 피해). 해골 3개는 강한 적이 몰려오는 대신 경험치 1.5배인 저주." },
      { title: "무기 6종", text: "단검, 불꽃 오라, 번개, 회전 고리, 하트, 행운 동전. 각 Lv.8까지 성장하고, 다시 돌리기로 운을 조절합니다." },
      { title: "직접 그린 도트", text: "캐릭터·적·아이콘 모두 코드 안의 문자 격자로 직접 그렸습니다. 외부 그림·음원 없이 동작합니다." },
      { title: "시뮬레이션으로 난이도 조절", text: "자동 플레이 봇으로 10분을 수십 배속으로 돌려 보며 성장 속도와 적의 세기를 맞췄습니다." },
    ],
    sections: [
      { title: "플레이 화면", image: "projects/lucky-spin/play.png", caption: "불꽃 오라와 회전 고리, 번개로 적을 막는 모습" },
      { title: "럭키 스핀", image: "projects/lucky-spin/slot.png", caption: "레벨이 오르면 슬롯을 한 칸씩 멈춰 무기를 강화합니다." },
      {
        title: "다음 단계",
        list: ["무기 두 개를 합치는 진화", "캐릭터 선택과 판 사이 영구 강화", "배경음악과 보스 패턴", "스팀 출시용 PC 버전"],
      },
    ],
    links: [{ label: "지금 해 보기", url: "projects/lucky-spin/play/index.html" }],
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
