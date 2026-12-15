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
