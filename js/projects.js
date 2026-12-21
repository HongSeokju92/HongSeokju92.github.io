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
    status: "사용 중",
    version: "v0.3.31",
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
      { title: "기본값은 안전하게", text: "원격 접속 받기는 기본 꺼짐, 접속마다 확인 창, 원격 받는 PC 화면에 '원격 접속 중' 표시와 즉시 끊기 버튼." },
      { title: "가볍게, 바뀐 칸만", text: "DXGI로 화면을 잡고 바뀐 칸만 보냅니다. 처음 버전보다 CPU는 약 1/5~1/9, 전송량은 약 1/16~1/58로 줄었고, 무거운 프로그램이 도는 PC에서는 캡처 스레드만 낮은 우선순위로 돌립니다." },
      { title: "실제로 쓰는 기능", text: "같은 네트워크 자동 찾기, 파일·폴더 끌어다 놓기, Ctrl+C/V로 글자·파일 복사, 한 PC에 최대 4대 동시 접속, 트레이 상주, 끊기면 자동 재연결." },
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
        title: "업데이트",
        list: [
          "새 버전을 이 홈페이지에 올리면 인터넷 되는 PC는 버튼 한 번으로 설치",
          "인터넷이 없는 PC는 연결된 PC가 원격으로 업데이트",
          "집 PC를 중계 서버로: 자동 실행 · 방화벽 · 공유기 포트 · 절전 막기를 한 번에 설정",
        ],
      },
      {
        title: "다음 단계",
        list: [
          "Windows 서비스 방식: 잠금 화면 · 재부팅 뒤에도 원격 (시험 중)",
          "여러 모니터",
        ],
      },
    ],
    links: [
      // 저장소나 다운로드를 공개하면 여기에 추가하세요.
      // { label: "GitHub 저장소", url: "https://github.com/HongSeokju92/RemoteDesk" },
      { label: "설치 파일 받기 (Windows, v0.3.31)", url: "remotedesk/download/RemoteDesk-Setup-0.3.31.exe" },
    ],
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

  {
    id: "dice-knights",
    name: "주사위 기사단",
    tagline: "주사위를 굴려 병사를 뽑고, 몰려오는 괴물에게서 성을 지키는 픽셀 게임",
    category: "game",
    status: "플레이 가능",
    version: "v1.5",
    date: "2026-12",
    icon: "projects/dice-knights/icon.svg",
    accent: "#b13e53",
    featured: true,
    tech: ["JavaScript", "HTML5 Canvas", "Web Audio", "픽셀 아트"],
    summary:
      "주사위 5개를 굴려 원하는 눈은 고정하고 나머지를 다시 굴린 뒤 출전합니다. 눈마다 농부 · 창병 · 궁수 · 기사 · 마법사가 합류하고, " +
      "같은 눈이 많을수록 강해집니다. 병사들은 자동으로 싸우고, 플레이어는 번개 마법과 유물 · 상점 선택으로 10웨이브를 버팁니다. " +
      "라이브러리 없이 캔버스로 직접 만들었고, 캐릭터와 적은 모두 손으로 한 칸씩 찍은 도트입니다. 기획부터 그림 · 음악 · 밸런스 테스트까지 혼자 만들었습니다.",
    highlights: [
      { title: "주사위로 짜는 군대", text: "처음 보는 병사는 하나로도 합류하고, 이미 있는 병사는 같은 눈 두 개부터 ★가 오릅니다. 스트레이트 · 풀하우스 · 6 세 개 같은 족보는 전체 강화." },
      { title: "고를 거리", text: "웨이브마다 유물 3개 중 하나, 금화 상점, ★3이 되면 병사마다 두 갈래 성장(속사 궁수 / 저격수 등)과 특성." },
      { title: "손맛", text: "때리기 전 젖히는 동작, 칼 궤적과 타격 불꽃, 치명타 멈칫, 화면 흔들림, 보스 처치 연출, 칩튠 배경음악." },
      { title: "다시 할 이유", text: "보통 · 어려움 · 무한 모드, 판이 끝나면 별가루로 강화소에서 영구 강화. 기록은 브라우저에 저장." },
    ],
    sections: [
      { title: "주사위 굴리기", image: "projects/dice-knights/roll.png", caption: "누른 주사위는 고정, 나머지는 다시 굴리기 (기본 2번). 오른쪽에 이번에 얻을 병사가 미리 보입니다." },
      { title: "전투", image: "projects/dice-knights/battle.png", caption: "병사는 자동으로 싸우고, 적을 쓰러뜨려 충전한 번개 마법은 직접 떨어뜨립니다." },
      { title: "조작", list: ["마우스 또는 터치: 주사위 누르기, 버튼 누르기", "R 다시 굴리기 · Enter 출전 · Q 번개 · F 배속 · Esc 일시정지 · M 소리", "휴대폰은 가로로 돌리면 크게 보입니다"] },
    ],
    links: [
      { label: "바로 플레이하기", url: "dice-knights/" },
    ],
  },

  {
    id: "mansik",
    name: "만식이",
    tagline: "반려견 약 · 병원 일정 알림, 산책 기록, 사진, 훈련까지 한곳에 모은 아이폰 앱",
    category: "app",
    status: "사용 중",
    version: "v0.4.0",
    date: "2026-12",
    icon: "projects/mansik/icon.png",
    accent: "#e8743b",
    tech: ["Flutter", "Dart", "iOS", "로컬 알림", "GPS", "GitHub Actions"],
    summary:
      "우리 집 강아지 만식이를 돌보려고 만든 앱입니다. 심장사상충약 · 영양제 · 접종 날짜가 되면 아침에 알려 주고, 누가 언제 챙겼는지 남겨서 두 번 먹이는 일을 막습니다. " +
      "산책은 시작 · 끝 버튼만 누르면 경로와 거리, 대소변이 기록되고, 사진 · 병원 기록 · 증상이 날짜별 타임라인으로 모입니다. " +
      "앱 얼굴인 도트 만식이는 코드로 그렸습니다. 기획부터 개발 · 테스트까지 혼자 만들었고, 실제 아이폰에 설치해 쓰고 있습니다.",
    highlights: [
      { title: "놓치지 않는 알림", text: "예정일 아침, 저녁 8시에 한 번 더, 백신 · 병원은 하루 전에도. 지난 일정은 다음 날 아침에 다시 알려 줍니다." },
      { title: "산책 기록", text: "화면이 꺼져도 경로를 따라가고, 거리 · 시간 · 동네 이름 · 쉬 / 응가를 남깁니다." },
      { title: "이럴 땐? 가이드", text: "행동의 뜻, 아플 때 집에서 볼 것과 바로 병원에 가야 할 신호, 먹으면 안 되는 음식 검색. 증상은 기록으로 남아 병원 갈 때 최근 2주를 보여 줍니다." },
      { title: "보상 기반 교육", text: "앉아 · 기다려 · 이리와 · 산책 줄 · 짖음 등 14개 레슨을 단계별로 연습하고 진도를 기록합니다. 내용은 수의 행동학 자료를 근거로 정리했습니다." },
    ],
    sections: [
      { title: "화면", image: "projects/mansik/screens-1.png", caption: "홈 · 산책 중 · 기록 (예시 데이터)" },
      { title: "", image: "projects/mansik/screens-2.png", caption: "일정 · 이럴 땐? 가이드 (예시 데이터)" },
      { title: "만드는 방식", list: ["앱스토어 없이 GitHub Actions(macOS)에서 iOS 빌드 → 아이폰에 직접 설치", "데이터는 휴대폰 안에 저장, 매일 자동 백업 사본", "화면 스타일 3가지 (기본 · 사진 다이어리 · 도트 게임)", "자동 테스트 18개"] },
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
