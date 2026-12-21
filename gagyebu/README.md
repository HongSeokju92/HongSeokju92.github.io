# 문자 가계부

카드 문자를 붙여 넣으면 알아서 분류해 주는 가계부 웹앱(PWA)입니다.

- 주소: https://hongseokju92.github.io/gagyebu/ → iPhone Safari에서 열고 공유 → 홈 화면에 추가
- 데이터는 그 폰의 브라우저 저장소(localStorage)에만 있습니다. 서버로 보내지 않습니다.
- 백업: 설정 → 백업 파일 만들기 (JSON). 다른 폰에서 불러오면 겹치는 건 빼고 합쳐집니다.

## 파일
- `js/parser.js` 카드사 문자 파서 (신한·삼성·KB국민·현대·롯데·하나·우리·NH·BC, 취소·할부·해외)
- `js/categorize.js` 가게 이름 → 분류, 정기 결제(구독) 찾기
- `js/app.js` 화면·저장, `js/demo.js` 예시 데이터 (`?demo=1`)
- `tests/` `node --test tests/*.test.js`
