import React from 'react';
import { AbsoluteFill, Composition, Img, Sequence, interpolate, registerRoot, staticFile, useCurrentFrame } from 'remotion';

const FPS = 24;
const plum = '#6f3744';
const paper = '#f8f1eb';
const ink = '#2f2321';
const font = '"Malgun Gothic", "Noto Sans KR", sans-serif';

const processScenes = [
  { seconds: 17, title: '우리 결혼 준비', purpose: '직접 결혼을 준비하며 찾은 문제', detail: '“예비부부들에게 도움이 될 수 있을만한 내용들을 직관적이고 편하게 도움을 줬으면 좋겠어.”',
    subtitle: '예식 준비 중 흩어져 있던 일정, 예산, 견적, 하객 기록을 한곳에 모았습니다.', image: 'invitation-theme-home.png' },
  { seconds: 23, title: '다음 일정과 납부를 먼저', purpose: '개선 1 · 홈 화면', before: 'before-home.png', after: 'after-home.png',
    detail: '처음에는 예식일이 화면의 큰 영역을 차지했습니다. 예식일을 한 줄로 압축하고, 다가오는 할 일과 다음 납부를 화면 위로 올렸습니다.',
    subtitle: '앱을 열자마자 무엇을 준비하고 얼마를 내야 하는지 확인할 수 있어요.' },
  { seconds: 23, title: '견적의 차이를 휴대폰에서 확인', purpose: '개선 2 · 업체 비교', before: 'before-mobile-compare.png', after: 'after-mobile-compare.png',
    detail: '처음에는 표 오른쪽을 보려면 가로로 스크롤해야 했습니다. 좁은 화면에서는 비교 항목 아래에 업체별 값을 배치했습니다.',
    subtitle: '업체 이름과 금액을 함께 읽고, 예상 합계와 포함 항목을 한 화면에서 확인합니다.' },
  { seconds: 21, title: '빈 일정에 바로 시작할 방법을', purpose: '개선 3 · 일정 화면', before: 'before-empty-schedule.png', after: 'after-empty-schedule.png',
    detail: '처음에는 빈 목록에 짧은 안내만 있고 설정 버튼은 아래에 있었습니다. 날짜 설정과 수동 추가를 안내 바로 옆에 넣었습니다.',
    subtitle: '예식일이 정해졌다면 기본 일정을 만들고, 미정이라면 할 일부터 적을 수 있어요.' },
  { seconds: 22, title: '예식 전후\n하객 집계', purpose: '개선 4 · 하객 관리', detail: '“여기 있는 개인정보는 전부 제거해주고 양식만 받아와서 웹앱에 활용해봐줄 수 있어?”',
    subtitle: '빈 CSV 양식에 입력한 하객을 가져와 예식 전 예상 인원과 예식 후 실제 인원을 확인합니다.', image: 'guest-sheet-flow.png' },
  { seconds: 20, title: '200명이 와도 250명분', purpose: '배포 검증 · Cloudflare D1', detail: '아모르아트 아트홀 공개 조건으로 200명은 1,805만 원, 300명은 2,080만 원으로 계산됩니다.',
    subtitle: '견적 6곳을 D1에서 조회합니다. 원하는 견적은 업체 후보와 예산 항목으로 이어집니다.', image: 'live-venue-db.png' },
  { seconds: 15, title: '청주 7일 예보와 예식일', purpose: '배포 검증 · Open-Meteo', detail: '홈에서 실제 주간 예보를 받아오고 예식일이 예보 기간에 들어오면 그 날짜를 강조합니다.',
    subtitle: 'GitHub Pages에서 예시 모드로 일정, 견적, 하객 관리를 체험할 수 있습니다.', image: 'live-weather.png' },
];

const trailerScenes = [
  { seconds: 7, purpose: '예비부부를 위한 웨딩 플래너', title: '우리 결혼 준비', detail: '업체 견적은 문자에, 하객 명단은 엑셀에 있나요?', subtitle: '결혼 준비에 필요한 기록을 한곳에 모아보세요.', image: 'invitation-theme-home.png' },
  { seconds: 9, purpose: '일정', title: '예식일만 정하면', detail: '상견례부터 청첩장까지, 시기에 맞춘 체크리스트가 생겨요.', subtitle: '완료한 일에 체크하고 직접 할 일도 추가하세요.', image: 'after-schedule.png' },
  { seconds: 10, purpose: '예산과 업체 비교', title: '견적과 납부일을 한눈에', detail: '웨딩홀·스드메 후보의 추가 비용을 비교하고, 다음 계약금·중도금·잔금을 챙겨요.', subtitle: '예상 합계와 포함 항목을 휴대폰에서도 확인할 수 있어요.', image: 'after-mobile-compare.png' },
  { seconds: 9, purpose: '하객 관리', title: '누가 오고, 몇 명이 식사할까', detail: '하객 명단을 가져와 청첩장 전달과 예상 식사 인원을 확인하세요.', subtitle: '예식 후에는 실제 참석과 축의금까지 정리할 수 있어요.', image: 'guest-sheet-flow.png' },
  { seconds: 8, purpose: '청주 웨딩홀 견적', title: '상담 전에 비용부터 가늠', detail: '공개 식대와 보증인원으로 예상 비용을 계산해 보세요.', subtitle: '저장한 견적은 업체 비교와 예산으로 이어집니다.', image: 'live-venue-db.png' },
  { seconds: 9, purpose: '우리 결혼 준비', title: '예시 플랜부터 둘러보세요', detail: '청주 주간 예보에서 예식일 날씨도 살펴보세요.', subtitle: 'sungsenal.github.io/our-wedding-planner/', image: 'live-weather.png' },
];

function Screenshot({ file }) {
  if (file === 'guest-sheet-flow.png') {
    return <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, height: '100%' }}>
      {[37.7, 72.6].map(offset => <div key={offset} style={{ overflow: 'hidden', border: '1px solid #eadad1', borderRadius: 9 }}>
        <Img src={staticFile(file)} style={{ display: 'block', width: '100%', transform: `translateY(-${offset}%)` }} />
      </div>)}
    </div>;
  }
  if (file.endsWith('-mobile-compare.png')) {
    return <div style={{ width: 390, height: '100%', margin: '0 auto', overflow: 'hidden', border: '1px solid #eadad1', borderRadius: 9 }}>
      <Img src={staticFile(file)} style={{ display: 'block', width: 390, transform: 'translateY(-747px)' }} />
    </div>;
  }
  const focusTop = file === 'live-venue-db.png';
  return <Img src={staticFile(file)} style={{ display: 'block', width: '100%', height: '100%', objectFit: focusTop ? 'cover' : 'contain', objectPosition: focusTop ? 'top' : 'center', borderRadius: 9 }} />;
}

function Scene({ scene }) {
  const frame = useCurrentFrame();
  const opacity = interpolate(frame, [0, 10], [.75, 1], { extrapolateRight: 'clamp' });
  const shift = interpolate(frame, [0, 10], [9, 0], { extrapolateRight: 'clamp' });
  const split = Boolean(scene.before);
  const caption = frame < scene.seconds * FPS * .55 ? scene.detail : scene.subtitle;
  return <AbsoluteFill style={{ background: paper, color: ink, fontFamily: font, padding: '32px 44px 76px' }}>
    <div style={{ opacity, transform: `translateY(${shift}px)`, flex: 1, minHeight: 0, display: 'flex', flexDirection: split ? 'column' : 'row', alignItems: 'stretch', gap: split ? 16 : 35 }}>
      <div style={{ display: 'flex', flexDirection: 'column', justifyContent: split ? 'flex-start' : 'center', width: split ? 'auto' : 373 }}>
        <div style={{ color: plum, fontWeight: 700, fontSize: 22 }}>{scene.purpose}</div>
        <div style={{ fontWeight: 850, fontSize: split ? 40 : 51, letterSpacing: '-.06em', lineHeight: 1.18, marginTop: 8, whiteSpace: scene.image === 'guest-sheet-flow.png' ? 'pre-line' : undefined, wordBreak: scene.image === 'guest-sheet-flow.png' ? 'keep-all' : undefined }}>{scene.title}</div>
      </div>
      {split
        ? <div style={{ flex: 1, minHeight: 0, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
          {[['고치기 전', scene.before], ['고친 뒤', scene.after]].map(([label, file]) =>
            <div key={file} style={{ minHeight: 0, display: 'grid', gridTemplateRows: '34px 1fr', padding: 10, background: 'white', border: '1px solid #eadad1', borderRadius: 12 }}>
              <div style={{ color: plum, fontWeight: 700, textAlign: 'center', fontSize: 19 }}>{label}</div>
              <div style={{ minHeight: 0 }}><Screenshot file={file} /></div>
            </div>)}
        </div>
        : <div style={{ flex: 1, minWidth: 0, padding: 11, background: '#fffdfa', border: '1px solid #eadad1', borderRadius: 13 }}><Screenshot file={scene.image} /></div>}
    </div>
    <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, minHeight: 66, display: 'flex', alignItems: 'center', justifyContent: 'center',
      textAlign: 'center', background: plum, color: 'white', fontSize: 22, fontWeight: 650, padding: '10px 42px', wordBreak: 'keep-all' }}>
      {caption}
    </div>
  </AbsoluteFill>;
}

function Timeline({ scenes }) {
  return <AbsoluteFill style={{ background: paper }}>
    {scenes.map((scene, index) => <Sequence key={scene.title} from={FPS * scenes.slice(0, index).reduce((sum, item) => sum + item.seconds, 0)}
      durationInFrames={FPS * scene.seconds}><Scene scene={scene} /></Sequence>)}
  </AbsoluteFill>;
}

const Process = () => <Timeline scenes={processScenes} />;
const Trailer = () => <Timeline scenes={trailerScenes} />;

function Root() {
  return <>
    <Composition id="Process" component={Process} durationInFrames={FPS * processScenes.reduce((sum, scene) => sum + scene.seconds, 0)} fps={FPS} width={1280} height={720} />
    <Composition id="Trailer" component={Trailer} durationInFrames={FPS * trailerScenes.reduce((sum, scene) => sum + scene.seconds, 0)} fps={FPS} width={1280} height={720} />
  </>;
}

registerRoot(Root);
