# 홍석주 포트폴리오 홈페이지

직접 만든 앱·툴·게임을 모아 보여 주는 정적 홈페이지입니다. 빌드 도구 없이 HTML · CSS · JS 파일만으로 동작하고 GitHub Pages(`https://hongseokju92.github.io`)에 올립니다.

## 파일 구성

| 파일 | 내용 |
|---|---|
| `index.html` | 메인 (소개 + 프로젝트 카드 목록, 분류 필터) |
| `project.html` | 프로젝트 상세 페이지 (`project.html?id=<id>`) — 내용은 데이터에서 자동 생성 |
| `js/site.js` | 이름 · 소개 문구 · 링크 · 분류 이름 |
| `js/projects.js` | **프로젝트 목록 (여기만 고치면 됨)** |
| `js/main.js` | 화면 그리는 코드 (보통 고칠 일 없음) |
| `css/style.css` | 디자인 (밝은/어두운 테마) |
| `projects/<id>/` | 프로젝트별 아이콘 · 그림 · 스크린샷 |

## 새 프로젝트 추가하기 (예: 픽셀 게임)

1. `projects/pixel-game/` 폴더를 만들고 아이콘(`icon.png`)과 스크린샷을 넣습니다.
2. `js/projects.js` 맨 아래 주석 예시를 복사해 내용을 채웁니다.
   - `category` 는 `app` · `tool` · `game` · `web` 중 하나 (새 분류는 `js/site.js` 의 `categories` 에 추가)
   - `featured: true` 를 주면 메인 맨 위에 큰 카드로 나옵니다.
   - 웹에서 바로 돌아가는 게임이면 `projects/pixel-game/play/index.html` 에 넣고 `links` 에 "플레이하기"로 연결하면 홈페이지에서 바로 실행됩니다.
3. 저장하고 `index.html` 을 브라우저로 열어 확인 → GitHub에 올리면 1~2분 뒤 사이트에 반영됩니다.

## 로컬에서 보기

`index.html` 을 더블클릭하면 됩니다 (서버 필요 없음).

## 올리기 (GitHub Pages)

저장소: `HongSeokju92/HongSeokju92.github.io` (main 브랜치 루트가 그대로 사이트)

```
git add .
git commit -m "프로젝트 추가: pixel-game"
git push
```

나중에 내 도메인을 붙이려면 저장소 Settings → Pages → Custom domain 에 도메인을 넣고, 도메인 업체 DNS에 GitHub Pages 주소를 연결합니다.
