# ZSSlider

볼륨이나 밝기처럼 범위 안에서 값 하나를 고르는 슬라이더입니다. 1개월·2개월처럼 정해진 칸에 걸리게도 쓸 수 있습니다. 두 값(범위)을 고를 때는 [ZSRangeSlider](./ZSRangeSlider)를 씁니다.

| 플랫폼 | 구현 |
|--------|------|
| iOS | zs-ui 네이티브 뷰(UIKit) |
| Android | zs-ui 네이티브 뷰(Compose) |

**모양과 동작 모두 두 플랫폼이 같습니다.** 두 플랫폼 다 iOS 시스템 슬라이더 치수 — 트랙 6pt·dp(가로 전체), 흰 캡슐 손잡이 36×24(부드러운 그림자, 끄는 동안 1.15배) — 로 그리고, 끄는 규칙·칸에 붙는 방식·진동·스크린 리더 조절도 똑같이 구현했습니다. 플랫폼 전용 prop은 없습니다. 높이만 각 플랫폼의 최소 터치 높이(iOS 44pt·Android 48dp)를 따릅니다.

## 기본 사용법

```tsx
import { useState } from 'react';
import { ZSSlider } from '@0610studio/zs-ui';

function Volume() {
  const [volume, setVolume] = useState(0.5);
  return <ZSSlider value={volume} onValueChange={setVolume} accessibilityLabel="볼륨" />;
}
```

## 세 가지 눈금

| 눈금 | 쓰는 법 | 값 | 손잡이 |
|------|---------|----|--------|
| 연속(볼륨) | `step`·`values` 없음 | `min`~`max` 사이 아무 값(기본 0~1) | 끄는 대로 움직입니다 |
| 고른 칸(1·2·3개월) | `min`·`max`·`step` | `min`부터 `step`마다. `max`는 늘 마지막 칸입니다 | 칸에서 칸으로 붙어 움직이고, 칸이 바뀔 때마다 짧게 진동합니다 |
| 고르지 않은 칸(1·3·6·12개월) | `values` | `values`의 값만 | 칸을 트랙에 같은 간격으로 놓습니다. 진동은 고른 칸과 같습니다 |

```tsx
{/* 고른 칸 — 1~12개월 */}
<ZSSlider min={1} max={12} step={1} value={months} onValueChange={setMonths} formatValue={(v) => `${v}개월`} accessibilityLabel="기간" />

{/* 고르지 않은 칸 — 이름까지 트랙 아래에 */}
<ZSSlider values={[1, 3, 6, 12]} value={months} onValueChange={setMonths} marks formatValue={(v) => `${v}개월`} accessibilityLabel="기간" />
```

칸이 있으면 트랙에 칸마다 점을 그립니다. 점 사이가 8pt·dp보다 좁아지면(예: 0~100을 1씩) 점을 생략합니다. `values`를 주면 `min`·`max`·`step`은 무시하고 개발 모드에서 경고합니다.

## 칸 이름 — `marks`

`marks`를 주면 트랙 아래에 이름을 씁니다. 손잡이가 선 칸의 이름은 `text` 색·강조 굵기, 나머지는 `textSecondary`입니다. 이름은 칸 위치에 가운데를 맞추고, 양 끝 이름은 슬라이더 폭 밖으로 나가지 않게 안으로 붙입니다.

| `marks` | 그리는 이름 |
|---------|-------------|
| `true` | 칸마다 `formatValue(값)`. 연속이면 양 끝(`min`·`max`) |
| `ZSSliderMark[]` | 준 값에만 준 이름. `values`를 쓸 때는 `values`에 있는 값만 그립니다 |

```tsx
<ZSSlider
  min={0}
  max={100}
  marks={[{ value: 0, label: '조용히' }, { value: 100, label: '크게' }]}
  value={volume}
  onValueChange={setVolume}
  accessibilityLabel="볼륨"
/>
```

이름 줄은 스크린 리더가 건너뜁니다 — 같은 내용을 손잡이가 값으로 읽습니다.

## Props — `ZSSliderProps`

| Prop | Type | Default | 설명 |
|------|------|---------|------|
| `value` | `number` | `undefined` | 값(제어) |
| `defaultValue` | `number` | `min`(또는 `values`의 첫 값) | 비제어 초기값 |
| `onValueChange` | `(value: number) => void` | `undefined` | 끄는 동안 바뀔 때마다 |
| `onValueChangeEnd` | `(value: number) => void` | `undefined` | 끌기·탭·스크린 리더 조절 한 번에 한 번 |
| `min` | `number` | `0` | |
| `max` | `number` | `1` | |
| `step` | `number` | `undefined` | 칸 크기. 없으면 연속입니다 |
| `values` | `number[]` | `undefined` | 고를 수 있는 값 목록(고르지 않은 칸) |
| `lowerLimit` | `number` | `undefined` | 끌 수 있는 가장 낮은 값. 트랙은 그대로 `min`부터입니다 |
| `upperLimit` | `number` | `undefined` | 끌 수 있는 가장 높은 값 |
| `marks` | `boolean \| ZSSliderMark[]` | `undefined` | 트랙 아래 칸 이름 |
| `formatValue` | `(value: number) => string` | 칸 값 숫자 / 연속은 % | 스크린 리더가 읽는 값, `marks: true`의 이름 |
| `disabled` | `boolean` | `false` | |
| `accessibilityLabel` | `string` | `undefined` | 스크린 리더가 읽는 이름. 없으면 개발 모드에서 경고합니다 |
| `style` | `StyleProp<ViewStyle>` | `undefined` | |
| `testID` | `string` | `undefined` | 손잡이에는 `${testID}-thumb`이 붙습니다 |

`ZSSliderProps`, `ZSSliderMark` 타입을 내보냅니다.

## 동작 (두 플랫폼 공통)

- **끌기** — 가로로 움직이기 시작하면 손잡이가 손가락 아래로 와서 따라옵니다. 세로로 먼저 움직이면 둘러싼 스크롤에 넘깁니다(스크롤 안에서 써도 됩니다).
- **탭** — 트랙을 탭하면 손잡이가 그 자리로 옵니다(칸이 있으면 가까운 칸).
- **한계** — `lowerLimit`·`upperLimit` 밖으로는 끌리지 않습니다. 칸이 있으면 한계 안의 칸에만 섭니다.
- **진동** — 칸이 있을 때 손잡이가 다른 칸으로 넘어갈 때마다(iOS 선택 피드백, Android 짧은 틱). 연속 슬라이더는 진동하지 않습니다.
- **제어** — 끄는 동안에는 손잡이가 손가락을 따르고, `value`가 바뀌면 그 값으로 옮깁니다.

## 접근성

손잡이 하나가 조절할 수 있는 요소입니다.

| | iOS (VoiceOver) | Android (TalkBack) |
|---|-----|---------|
| 읽는 것 | `accessibilityLabel`, `formatValue(값)`, 조절 가능 | `accessibilityLabel`, `formatValue(값)` |
| 조절 | 위·아래로 쓸기 | 위·아래로 쓸기(또는 음량 키) |
| 한 번에 | 칸이 있으면 한 칸, 연속이면 트랙의 10분의 1 | 같음 |

## 색

| 부분 | 색 |
|------|----|
| 채운 트랙 | `primary` |
| 빈 트랙 | `surface4` |
| 손잡이 | 흰색(두 플랫폼, 비활성도 같음) |
| 칸 점 | 채운 쪽 `surface4` · 빈 쪽 `primary` |
| 비활성 | 채운 트랙·점 `text` 38%, 빈 트랙 `text` 12% |

## 관련 문서

- [ZSRangeSlider](./ZSRangeSlider) — 두 값(범위) 고르기
- [ZSSegmentedControl](./ZSSegmentedControl) — 선택지가 2~5개로 적을 때
