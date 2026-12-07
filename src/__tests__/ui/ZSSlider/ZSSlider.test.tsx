import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Platform } from 'react-native';
import ZSSlider from '../../../ui/ZSSlider';
import { sliderColors, sliderMetrics } from '../../../ui/ZSSlider/SliderBody';
import { getTestTheme, setTestTheme } from '../../utils/theme';
import { getByHostType, queryAllByHostType } from '../../utils/hostQueries';

// Stop names are hidden from screen readers (the thumbs read the value), so queries include hidden elements
const HIDDEN = { includeHiddenElements: true };

jest.mock('../../../context/ThemeContext', () => require('../../utils/theme').mockThemeModule());

const native = () => getByHostType('ZSSliderView');
const change = (positions: number[], stopIndices: number[]) => ({ nativeEvent: { positions, stopIndices } });
const platform = Platform as { OS: string };
const flat = (style: unknown): Record<string, unknown> => Object.assign({}, ...[style].flat(3).filter(Boolean));

describe('ZSSlider', () => {
  afterEach(() => {
    platform.OS = 'ios';
    setTestTheme();
  });

  it('연속 슬라이더는 칸·진동 없이 0~1 위치를 네이티브에 넘긴다', async () => {
    await render(<ZSSlider defaultValue={0.3} accessibilityLabel="볼륨" testID="volume" />);
    expect(native().props).toMatchObject({
      thumbCount: 1,
      positions: [0.3],
      stops: [],
      stopValues: [],
      min: 0,
      max: 1,
      limits: [0, 1],
      minDistance: 0,
      allowCross: false,
      haptics: false,
      enabled: true,
      rtl: false,
      thumbLabels: ['볼륨'],
      thumbTexts: ['30%'],
      thumbTestIDs: ['volume-thumb'],
    });
    expect(native().props.a11yStops).toHaveLength(11);
    expect(native().props.a11yTexts[5]).toBe('50%');
    expect(screen.getByTestId('volume')).toBeTruthy();
  });

  it('두 플랫폼 모두 iOS 시스템 슬라이더 치수라 트랙 시작은 손잡이 반폭 18 — 터치 높이만 iOS 44pt·Android 48dp', async () => {
    await render(<ZSSlider accessibilityLabel="볼륨" />);
    expect(native().props.style).toEqual({ height: 44 });
    expect(sliderMetrics()).toEqual({ height: 44, inset: 18 });
    platform.OS = 'android';
    await render(<ZSSlider accessibilityLabel="볼륨" />);
    expect(native().props.style).toEqual({ height: 48 });
    expect(sliderMetrics()).toEqual({ height: 48, inset: 18 });
  });

  it('step 이 있으면 칸과 진동을 켜고, 칸 번호로 받은 값을 알린다', async () => {
    const onValueChange = jest.fn();
    const onValueChangeEnd = jest.fn();
    await render(<ZSSlider min={1} max={12} step={1} defaultValue={3} onValueChange={onValueChange} onValueChangeEnd={onValueChangeEnd} accessibilityLabel="기간" formatValue={(v) => `${v}개월`} />);
    expect(native().props.haptics).toBe(true);
    expect(native().props.stopValues).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    expect(native().props.thumbTexts).toEqual(['3개월']);
    expect(native().props.a11yTexts[0]).toBe('1개월');
    await act(() => native().props.onValueChange(change([5 / 11], [5])));
    expect(onValueChange).toHaveBeenCalledWith(6);
    expect(native().props.positions).toEqual([5 / 11]);
    await act(() => native().props.onValueChangeEnd(change([5 / 11], [5])));
    expect(onValueChangeEnd).toHaveBeenCalledWith(6);
  });

  it('고르지 않은 칸(values)은 같은 간격으로 놓고 그 값만 알린다', async () => {
    const onValueChange = jest.fn();
    await render(<ZSSlider values={[1, 3, 6, 12]} defaultValue={6} onValueChange={onValueChange} accessibilityLabel="기간" />);
    expect(native().props.stops).toEqual([0, 1 / 3, 2 / 3, 1]);
    expect(native().props.positions).toEqual([2 / 3]);
    await act(() => native().props.onValueChange(change([1], [3])));
    expect(onValueChange).toHaveBeenCalledWith(12);
  });

  it('제어: value 를 바꾸지 않으면 위치도 그대로다', async () => {
    const onValueChange = jest.fn();
    await render(<ZSSlider value={0.5} onValueChange={onValueChange} accessibilityLabel="볼륨" />);
    await act(() => native().props.onValueChange(change([0.9], [-1])));
    expect(onValueChange).toHaveBeenCalledWith(0.9);
    expect(native().props.positions).toEqual([0.5]);
  });

  it('값은 칸·한계에 맞춰 보여준다 — 범위 밖 value 는 끝에 붙는다', async () => {
    await render(<ZSSlider min={0} max={100} step={10} lowerLimit={20} value={3} accessibilityLabel="볼륨" />);
    expect(native().props.positions).toEqual([0.2]);
    expect(native().props.limits).toEqual([0.2, 1]);
  });

  it('values 가 같은 내용이면 새 배열이어도 scale 을 다시 만들지 않는다', async () => {
    const { rerender } = await render(<ZSSlider values={[1, 2, 3]} accessibilityLabel="x" />);
    const first = native().props.stops;
    await rerender(<ZSSlider values={[1, 2, 3]} accessibilityLabel="x" />);
    expect(native().props.stops).toBe(first);
  });

  it('비활성이면 enabled 를 끄고 흐린 text 색으로 칠한다 — 손잡이는 흰 캡슐 그대로', async () => {
    const { colors } = getTestTheme();
    await render(<ZSSlider disabled accessibilityLabel="볼륨" />);
    expect(native().props.enabled).toBe(false);
    expect(native().props.colors).toEqual(sliderColors(colors, true));
    expect(native().props.colors.thumb).toBe('#FFFFFF');
  });

  it('색은 두 플랫폼이 같다 — 채움 primary · 빈 트랙 surface4 · 눈금은 반대 색 · 손잡이 흰색', () => {
    const { colors } = getTestTheme();
    const roles = { activeTrack: colors.primary, inactiveTrack: colors.surface4, thumb: '#FFFFFF', activeTick: colors.surface4, inactiveTick: colors.primary };
    expect(sliderColors(colors, false)).toEqual(roles);
    platform.OS = 'android';
    expect(sliderColors(colors, false)).toEqual(roles);
    expect(sliderColors(colors, true).thumb).toBe('#FFFFFF');
  });

  it('marks: 칸 이름을 트랙 아래에 그리고, 지금 값의 이름은 text 색·강조 굵기다 — 재기 전에는 숨긴다', async () => {
    const { colors, typography } = getTestTheme();
    await render(<ZSSlider values={[1, 3, 6]} defaultValue={3} marks formatValue={(v) => `${v}개월`} accessibilityLabel="기간" testID="period" />);
    expect(screen.getByTestId('zs-slider-marks', HIDDEN).props.importantForAccessibility).toBe('no-hide-descendants');
    expect(flat(screen.getByText('1개월', HIDDEN).props.style)).toMatchObject({ ...typography.caption, color: colors.textSecondary, opacity: 0 });
    expect(flat(screen.getByText('3개월', HIDDEN).props.style)).toMatchObject({ ...typography.emphasized.caption, color: colors.text, opacity: 0 });
  });

  it('marks: 비활성이면 이름도 흐리게 그리고 강조하지 않는다', async () => {
    const { colors, typography } = getTestTheme();
    await render(<ZSSlider values={[1, 3]} defaultValue={3} marks disabled accessibilityLabel="기간" testID="period" />);
    await act(() => fireEvent(screen.getByTestId('period'), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 200, height: 70 } } }));
    await act(() => fireEvent(screen.getByText('3', HIDDEN), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 10, height: 18 } } }));
    expect(flat(screen.getByText('3', HIDDEN).props.style)).toMatchObject({ ...typography.caption, color: colors.textSecondary, opacity: 0.38 });
  });

  it('marks: 폭과 이름 폭을 재면 칸 위치에 가운데 맞추고 양 끝 안에 넣는다', async () => {
    await render(<ZSSlider values={[1, 3, 6]} defaultValue={3} marks formatValue={(v) => `${v}개월`} accessibilityLabel="기간" testID="period" />);
    await act(() => fireEvent(screen.getByTestId('period'), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 336, height: 70 } } }));
    for (const label of ['1개월', '3개월', '6개월']) {
      await act(() => fireEvent(screen.getByText(label, HIDDEN), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 40, height: 18 } } }));
    }
    const left = (label: string) => flat(screen.getByText(label, HIDDEN).props.style).left;
    // 트랙: 18 ~ 318 (300 폭). 1개월 x=18 → 0 에 붙음, 3개월 x=168 → 148, 6개월 x=318 → 296(=336-40)
    expect(left('1개월')).toBe(0);
    expect(left('3개월')).toBe(148);
    expect(left('6개월')).toBe(296);
  });

  it('이름 없는 슬라이더는 개발 중 경고한다', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    await render(<ZSSlider />);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('ZSSlider'));
    warn.mockRestore();
  });

  it('marks 가 없으면 칸 이름 줄을 그리지 않는다', async () => {
    await render(<ZSSlider accessibilityLabel="볼륨" />);
    expect(queryAllByHostType('Text')).toHaveLength(0);
  });
});
