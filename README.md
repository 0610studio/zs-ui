
<img width="100%" alt="zsui" src="https://0610studio.github.io/zs-ui/img/zs-banner.png">

This library was created using [create-expo-module](https://docs.expo.dev/modules/get-started/), a tool for creating native modules for Expo projects.

# ZS-ui

ZS-ui는 JavaScript만으로 구현된 Expo용 UI 컴포넌트 라이브러리입니다.

다크 모드, 테마, 타이포그래피, Alert, BottomSheet와 같은 주요 UI 요소가 포함되어 있으며, 직관적이고 일관된 사용자 인터페이스를 구현할 수 있습니다.

<br />

## 설치

```bash
npx expo install @0610studio/zs-ui
```

<br />

## 사용법

사용법은 [문서](https://0610studio.github.io/zs-ui/docs/intro)를 확인해주세요.

<br />

### Playground

문서 사이트의 [Playground](https://0610studio.github.io/zs-ui/docs/Playground)에서 저장소 소스로 빌드한 예제를 바로 조작할 수 있습니다.

저장소를 받아 실제 기기에서 확인하려면 아래를 실행합니다. 이 저장소는 **pnpm만 사용합니다.**

```bash
pnpm install
pnpm start:ios       # iOS 시뮬레이터
pnpm start:android   # Android 에뮬레이터
```

<br />

### 플랫폼 지원

Skia를 사용하는 `ZSBorderBeam`, `ZSSkeleton`의 shimmer 효과는 iOS·Android 전용입니다. 웹에서는 효과 없이 콘텐츠만 렌더링됩니다. 그 외 컴포넌트는 웹을 포함한 세 플랫폼에서 동작합니다.

<br />
<!-- TEST_RESULTS -->
## 테스트 결과

| 항목 | 값 |
|------|-----|
| **상태** | ✅ 성공 |
| **실행 시간** | 2026. 08. 31. 오후 04:11 |
| **전체 테스트** | 281 |
| **성공** | ✅ 281 |
| **실패** | ✅ 0 |
| **성공률** | 100.0% |

### 📊 코드 커버리지

| 항목 | 커버리지 | 상태 |
|------|---------|------|
| **Statements** | 93.0% | 🟢 |
| **Branches** | 88.8% | 🟡 |
| **Functions** | 80.6% | 🟡 |
| **Lines** | 93.0% | 🟢 |

### ✅ 모든 테스트 통과

<!-- TEST_RESULTS -->
