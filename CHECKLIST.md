# CHECKLIST

- 앱 이름: 우리 결혼 준비
- 공개 저장소: https://github.com/sungsenal/our-wedding-planner
- 배포 주소: https://sungsenal.github.io/our-wedding-planner/

## 제출 영상

- **만든 과정 · 2분 21초** · 홈 정보 순서, 모바일 견적 비교, 빈 일정 화면의 전후 비교와 바꾼 이유를 담았습니다. 하객 양식에 관해 실제로 요청한 문장과 배포판의 청주 견적 및 예보 확인 화면도 들어갑니다.
- **트레일러 · 52초** · 결혼 준비 중인 예비부부가 일정, 업체 견적, 예산, 하객을 한곳에서 관리하는 흐름을 보여줍니다.
- 두 제출 영상은 제작자가 장면별로 직접 녹음한 내레이션과 화면 자막을 포함합니다.
- [제작 코드](video/src/index.jsx) · [내레이션 대본](video/NARRATION.md)

## 배포 화면 확인

| 확인할 상태 | 확인 방법 |
|---|---|
| 첫 화면과 빈 일정 | 홈에서 예식일과 다음 할 일·납부의 순서를 확인합니다. 새 브라우저에서 일정 탭을 열면 예식일 설정과 할 일 추가를 함께 볼 수 있습니다. [홈](https://sungsenal.github.io/our-wedding-planner/#home) · [일정](https://sungsenal.github.io/our-wedding-planner/#schedule) |
| 모바일 업체 비교 | 휴대폰에서 예시 모드를 연 뒤 업체 비교의 후보를 선택합니다. 견적과 포함 항목 아래에 각 업체 이름과 값이 표시됩니다. [모바일 화면](screenshots/after-mobile-compare.png) · [업체 비교](https://sungsenal.github.io/our-wedding-planner/#vendors) |
| 입력 오류 | 청주 견적의 예상 식사 인원에 1000을 입력하면 입력 범위 안내가 나오고 예상 합계가 숨겨집니다. **200명** 버튼을 누르면 계산 결과가 다시 표시됩니다. [청주 견적](https://sungsenal.github.io/our-wedding-planner/#cheongju) |

## 가산점 확인

- **DB** · [배포된 청주 견적](https://sungsenal.github.io/our-wedding-planner/?release=live-data#cheongju)에서 Cloudflare D1으로 불러온 6곳의 공개 견적이 화면에 표시됩니다. **200명** 선택 시 아모르아트 아트홀은 보증인원 250명으로 계산한 **18,050,000원**을 표시합니다. [DB 조회 API](https://sungsenal-wedding-venue-data.nativeterrapin3.chatgpt.site/api/venues) · [예시 화면](screenshots/live-venue-db.png)
- **외부 API** · [배포된 홈](https://sungsenal.github.io/our-wedding-planner/?release=live-data#home) 하단에서 Open-Meteo의 청주 7일 예보가 표시됩니다. 예시 모드에서 예보 기간 내 날짜를 예식일로 설정하면 해당 날짜가 강조됩니다. [예시 화면](screenshots/live-weather.png)

| 축 | 항목 | AI가 처음 준 것 | 내가 바꾼 것 | 바꾼 이유 |
|---|---|---|---|---|
| 디자인 | 홈의 정보 순서 | [첫 화면](screenshots/before-home.png)에서 큰 예식일 영역 아래에 할 일과 납부를 배치 | [개선 화면](screenshots/after-home.png)에서 예식일과 진행률을 압축하고 할 일과 납부를 위로 올림 | 앱을 열면 날짜를 아는 사용자가 다음 행동부터 확인할 수 있음 |
| 디자인 | 휴대폰 업체 비교 | [가로로 넘기는 표](screenshots/before-mobile-compare.png)에서 업체 이름과 비용 일부가 접힘 | [항목별 비교](screenshots/after-mobile-compare.png)에서 견적, 추가 비용, 포함 항목 아래에 업체 이름과 값을 배치 | 휴대폰으로 견적을 볼 때 가로 스크롤 없이 업체 간 차이를 확인할 수 있음 |
| 디자인 | 빈 일정 화면 | [빈 체크리스트](screenshots/before-empty-schedule.png) 아래에 예식일 설정 버튼이 따로 있고 일정 추가는 제목 옆에 배치 | [첫 일정 안내](screenshots/after-empty-schedule.png) 안에 예식일 설정과 할 일 직접 추가를 함께 배치 | 예식일이 정해진 경우와 미정인 경우 모두 바로 시작할 수 있음 |
| 디자인 | 비교 후보 다시 찾기 | 업체 유형을 바꿀 때마다 선택이 풀리고, 후보가 많으면 목록에서 직접 찾아야 함 | [업체 후보 화면](screenshots/vendor-shortlist.png)에 검색과 비교표 이동 버튼을 추가하고, 유형별 선택을 브라우저에 저장 | 상담을 여러 번 나눠 받아도 이전 후보를 다시 고르지 않고 비교를 이어갈 수 있음 |
| 디자인 | 처음 상담할 때 예산 가늠 | 예시 모드의 가상 업체나 사용자가 직접 입력한 견적만 볼 수 있음 | [청주 견적 화면](screenshots/cheongju-quotes.png)에서 출처별 가격 조건과 식사 인원으로 계산한 비용을 보여주고 내 업체 후보에 복사할 수 있게 함 | 보증인원과 장식비를 확인하고 상담 전 같은 인원으로 비용을 가늠할 수 있음 |
| 디자인 | 모바일 청첩장 전달 | 하객 목록에서 전달 여부만 기록할 수 있음 | [하객 화면 상단](screenshots/mobile-invitation.png)에서 등록한 청첩장을 열거나 주소를 복사할 수 있게 함 | 하객 명단과 보낼 링크를 같은 화면에서 확인할 수 있음 |
| 디자인 | 청첩장 분위기의 홈 | 짙은 와인색 예식일 배너와 추상적인 링 장식을 사용 | [홈](screenshots/invitation-theme-home.png)을 아이보리와 빨간 하트 풍선, 세리프 제목으로 바꾸고 [모바일](screenshots/invitation-theme-mobile.png)에서는 배경을 오른쪽에 배치 | 실제 청첩장의 분위기를 앱에 이어가면서 예식일, 진행률, 버튼을 읽기 쉽게 보여주기 위해 |
| 디자인 | 업체 견적을 예산으로 연결 | 후보에 저장한 견적을 예산에서 다시 입력해야 함 | [예산 화면](screenshots/vendor-budget-flow.png)에서 불러온 견적의 상태와 실제 납부 일정을 함께 확인하고 양가 지원금과 분담을 계산 | 같은 금액을 다시 입력하지 않고 예상 비용과 납부 여부를 한곳에서 확인할 수 있음 |
| 디자인 | 하객 명단 입력과 모임 확인 | 하객을 하나씩 등록해야 하고 미전달·답례 필요 명단을 눈으로 찾아야 함 | [하객 화면](screenshots/guest-sheet-flow.png)에 빈 CSV 양식, 가져오기와 모임·후속 작업 필터를 배치 | 엑셀에서 정리한 행을 한 번에 가져오고 전달할 사람을 바로 확인할 수 있음 |
| 디자인 | 예식 전후 하객 집계 | 전체 하객, 식사 인원과 축의금 합계만 한 화면에서 확인 | [하객 화면](screenshots/guest-sheet-flow.png)에 신랑측·신부측·공통을 나눈 예식 전 예상 집계와 예식 후 실제 집계를 추가 | 보증인원과 종이 청첩장 수를 먼저 확인하고 예식 뒤에는 실제 인원과 식대를 따로 정산할 수 있음 |
| DB | 청주 웨딩홀 공개 견적 | 브라우저에 포함된 견적 데이터로 계산 | [청주 견적](screenshots/live-venue-db.png)에서 Cloudflare D1의 공개 견적을 조회하고 연결 상태를 표시 | 데이터베이스에서 받은 요금과 조건을 실제 견적 계산과 업체 후보 저장에 바로 사용하기 위해 |
| API | 예식일을 기준으로 보는 청주 날씨 | 홈에 일정과 비용 정보만 표시 | [청주 7일 예보](screenshots/live-weather.png)를 Open-Meteo에서 가져와 예식일을 강조 | 예식이 가까워졌을 때 이동이나 야외 촬영을 준비하며 해당 날짜의 예보를 바로 확인할 수 있음 |
