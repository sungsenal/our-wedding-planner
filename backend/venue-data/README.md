# 청주 견적 데이터 API

Cloudflare Worker에서 `GET /api/venues`를 제공하고 D1의 `venues` 테이블을 조회합니다. 최초 조회에서 테이블이 비어 있으면 버전 관리된 공개 견적을 넣고 다시 조회합니다.

Sites 호스팅에서 Worker를 배포할 때 이 폴더의 파일을 서버 체크아웃에 복사하고 `docs/cheongju.js`를 같은 체크아웃의 `seed.js`로 복사합니다. 서버 체크아웃의 `.openai/hosting.json`에서 프로젝트 ID와 `"d1": "DB"` 설정을 사용합니다. `node build.mjs`로 빌드하면 호스팅 매니페스트, 스키마, Worker와 초기 데이터가 `dist`에 복사됩니다.
