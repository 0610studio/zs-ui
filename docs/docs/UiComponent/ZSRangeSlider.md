# ZSRangeSlider

가격대나 기간처럼 시작과 끝, 두 값을 고르는 슬라이더입니다. 값 하나는 [ZSSlider](./ZSSlider)를 씁니다.

| 플랫폼 | 구현 |
|--------|------|
| iOS | zs-ui 네이티브 뷰(UIKit) — iOS에는 시스템 범위 슬라이더가 없습니다 |
| Android | zs-ui 네이티브 뷰(Compose) |

모양(iOS 시스템 슬라이더 치수의 손잡이 둘), 눈금(연속·`step`·`values`), 칸 이름(`marks`), 진동, 한계는 [ZSSlider](./ZSSlider#세-가지-눈금)와 같고 두 플랫폼이 같습니다. 이 문서는 손잡이가 둘이라 달라지는 것만 씁니다.

## 기본 사용법

```tsx
import { useState } from 'react';
import { ZSRangeSlider, type ZSSliderRange } from '@0610studio/zs-ui';

function PriceFilter() {
  const [price, setPrice] = useState<ZSSliderRange>({ start: 10000, end: 50000 });
  return (
    <ZSRangeSlider
      min={0}
      max={100000}
      step={5000}
      value={price}
      onValueChange={setPrice}
      formatValue={(v) => `${v.toLocaleString()}원`}
      accessibilityLabel="가격"
    />
  );
}
```

## 겹침·간격·교차

| 설정 | 손잡이가 다른 손잡이에 닿으면 |
|------|-------------------------------|
| 기본(`minDistance` 0) | 거기서 멈춥니다. 두 손잡이가 같은 값에 겹칠 수 있습니다 |
| `minDistance={n}` | 값 차이가 `n`이 되는 곳에서 멈춥니다 — 겹치지 않습니다. 처음 값이 더 가까우면 끝을 밀고, 끝이 `max`면 시작을 당깁니다 |
| `allowCross` | 그대로 넘어가고, 넘는 순간 시작·끝이 바뀝니다. 알리는 값은 늘 `start ≤ end`입니다. `minDistance`가 0보다 크면 켜지지 않습니다(개발 모드 경고) |

**겹친 손잡이를 잡을 때** — 두 손잡이가 모두 손가락 아래(24pt·dp 안)에 있으면 처음 움직인 방향으로 고릅니다. 시작 쪽(왼쪽, RTL이면 오른쪽)으로 끌면 시작 손잡이, 끝 쪽으로 끌면 끝 손잡이가 움직입니다. 그래서 겹쳐 있어도 어느 쪽으로든 바로 벌릴 수 있습니다. 탭은 탭한 쪽 손잡이가 옵니다.

```tsx
{/* 1~12개월 중 최소 2개월 차이 */}
<ZSRangeSlider min={1} max={12} step={1} minDistance={2} value={period} onValueChange={setPeriod} marks formatValue={(v) => `${v}개월`} accessibilityLabel="기간" />

{/* 손잡이를 구분할 필요 없는 범위 — 넘어가도 된다 */}
<ZSRangeSlider allowCross value={hours} onValueChange={setHours} min={0} max={24} step={1} accessibilityLabel="시간대" />
```

## Props — `ZSRangeSliderProps`

[ZSSlider의 눈금·표시 props](./ZSSlider#props--zssliderprops)(`min`, `max`, `step`, `values`, `lowerLimit`, `upperLimit`, `marks`, `formatValue`, `disabled`, `style`)를 같은 뜻으로 받고, 다음이 다릅니다.

| Prop | Type | Default | 설명 |
|------|------|---------|------|
| `value` | `ZSSliderRange` | `undefined` | `{ start, end }`(제어) |
| `defaultValue` | `ZSSliderRange` | 눈금 전체 | 비제어 초기값 |
| `onValueChange` | `(range: ZSSliderRange) => void` | `undefined` | 끄는 동안 바뀔 때마다 |
| `onValueChangeEnd` | `(range: ZSSliderRange) => void` | `undefined` | 끌기·탭·스크린 리더 조절 한 번에 한 번 |
| `minDistance` | `number` | `0` | 최소 값 차이. 0이면 겹칠 수 있습니다 |
| `allowCross` | `boolean` | `false` | 손잡이가 서로 넘어가게 합니다 |
| `accessibilityLabel` | `string` | `undefined` | 두 손잡이 이름 앞에 붙습니다(예: "가격, 최솟값") |
| `startAccessibilityLabel` | `string` | `accessibilityLabels.rangeStart` | 시작 손잡이 이름 |
| `endAccessibilityLabel` | `string` | `accessibilityLabels.rangeEnd` | 끝 손잡이 이름 |
| `testID` | `string` | `undefined` | 손잡이에는 `${testID}-start`·`${testID}-end`가 붙습니다 |

`ZSRangeSliderProps`, `ZSSliderRange` 타입을 내보냅니다.

## 접근성

손잡이마다 따로 조절하는 요소입니다. 이름은 `startAccessibilityLabel`·`endAccessibilityLabel` → [`ThemeProvider` `accessibilityLabels`](../Provider/ThemeProvider#스크린-리더-문구--accessibilitylabels)의 `rangeStart`·`rangeEnd` → 영어('Range start'·'Range end') 순서로 정합니다. 스크린 리더로 조절할 때는 `allowCross`여도 넘어가지 않고 다른 손잡이(또는 `minDistance`)에서 멈춥니다. 두 손잡이가 겹치거나 가까우면 손잡이를 더듬어 찾는 영역을 가운데에서 반씩 나눕니다 — 시작 쪽이 시작 손잡이, 끝 쪽이 끝 손잡이입니다.

## 관련 문서

- [ZSSlider](./ZSSlider) — 값 하나 고르기
