import { act, render, screen } from '@testing-library/react-native';
import ZSRangeSlider from '../../../ui/ZSRangeSlider';
import { setTestTheme } from '../../utils/theme';
import { getByHostType } from '../../utils/hostQueries';

// Stop names are hidden from screen readers (the thumbs read the value), so queries include hidden elements
const HIDDEN = { includeHiddenElements: true };

jest.mock('../../../context/ThemeContext', () => require('../../utils/theme').mockThemeModule());

const native = () => getByHostType('ZSSliderView');
const change = (positions: number[], stopIndices: number[]) => ({ nativeEvent: { positions, stopIndices } });

describe('ZSRangeSlider', () => {
  afterEach(() => setTestTheme());

  it('손잡이 둘, 기본값은 scale 전체 — 손잡이 이름은 테마 기본(Range start·end)', async () => {
    await render(<ZSRangeSlider testID="price" />);
    expect(native().props).toMatchObject({
      thumbCount: 2,
      positions: [0, 1],
      minDistance: 0,
      allowCross: false,
      thumbLabels: ['Range start', 'Range end'],
      thumbTestIDs: ['price-start', 'price-end'],
      thumbTexts: ['0%', '100%'],
    });
  });

  it('손잡이 이름은 accessibilityLabels 를 따르고, accessibilityLabel 을 앞에 붙인다', async () => {
    setTestTheme({ accessibilityLabels: { rangeStart: '최소', rangeEnd: '최대' } });
    await render(<ZSRangeSlider accessibilityLabel="가격" />);
    expect(native().props.thumbLabels).toEqual(['가격, 최소', '가격, 최대']);
    await render(<ZSRangeSlider startAccessibilityLabel="출발" endAccessibilityLabel="도착" />);
    expect(native().props.thumbLabels).toEqual(['출발', '도착']);
  });

  it('겹침을 허용한다 — 같은 값이면 두 손잡이가 한 자리에 선다', async () => {
    await render(<ZSRangeSlider min={0} max={10} step={1} defaultValue={{ start: 5, end: 5 }} />);
    expect(native().props.positions).toEqual([0.5, 0.5]);
  });

  it('minDistance 를 네이티브에 넘기고, 처음 값도 그만큼 벌린다', async () => {
    await render(<ZSRangeSlider min={0} max={10} step={1} minDistance={2} defaultValue={{ start: 5, end: 5 }} />);
    expect(native().props.minDistance).toBe(2);
    expect(native().props.positions).toEqual([0.5, 0.7]);
  });

  it('allowCross 는 minDistance 0 일 때만 켜고, 함께 주면 경고한다', async () => {
    await render(<ZSRangeSlider allowCross />);
    expect(native().props.allowCross).toBe(true);
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    await render(<ZSRangeSlider allowCross minDistance={0.1} />);
    expect(native().props.allowCross).toBe(false);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('allowCross'));
    warn.mockRestore();
  });

  it('음수·NaN minDistance 는 0 으로 본다', async () => {
    await render(<ZSRangeSlider minDistance={-3} />);
    expect(native().props.minDistance).toBe(0);
    await render(<ZSRangeSlider minDistance={Number.NaN} />);
    expect(native().props.minDistance).toBe(0);
  });

  it('바뀐 값은 { start, end } 로 알리고, 넘어간 손잡이도 start ≤ end 로 맞춘다', async () => {
    const onValueChange = jest.fn();
    const onValueChangeEnd = jest.fn();
    await render(<ZSRangeSlider values={[1, 3, 6, 12]} onValueChange={onValueChange} onValueChangeEnd={onValueChangeEnd} allowCross />);
    await act(() => native().props.onValueChange(change([1 / 3, 2 / 3], [1, 2])));
    expect(onValueChange).toHaveBeenLastCalledWith({ start: 3, end: 6 });
    expect(native().props.positions).toEqual([1 / 3, 2 / 3]);
    await act(() => native().props.onValueChange(change([1, 0], [3, 0])));
    expect(onValueChange).toHaveBeenLastCalledWith({ start: 1, end: 12 });
    await act(() => native().props.onValueChangeEnd(change([0, 1], [0, 3])));
    expect(onValueChangeEnd).toHaveBeenCalledWith({ start: 1, end: 12 });
  });

  it('제어: value 를 바꾸지 않으면 위치도 그대로다', async () => {
    const onValueChange = jest.fn();
    await render(<ZSRangeSlider value={{ start: 0.2, end: 0.8 }} onValueChange={onValueChange} />);
    await act(() => native().props.onValueChange(change([0.4, 0.8], [-1, -1])));
    expect(onValueChange).toHaveBeenCalledWith({ start: 0.4, end: 0.8 });
    expect(native().props.positions).toEqual([0.2, 0.8]);
  });

  it('marks: 두 손잡이가 선 칸 이름을 모두 강조한다', async () => {
    await render(<ZSRangeSlider values={[1, 3, 6, 12]} defaultValue={{ start: 3, end: 12 }} marks formatValue={(v) => `${v}개월`} />);
    expect(screen.getByText('1개월', HIDDEN)).toBeTruthy();
    expect(screen.getByText('12개월', HIDDEN)).toBeTruthy();
    expect(native().props.a11yTexts).toEqual(['1개월', '3개월', '6개월', '12개월']);
  });

  it('잘못된 이벤트(손잡이 하나)는 무시한다', async () => {
    const onValueChange = jest.fn();
    const onValueChangeEnd = jest.fn();
    await render(<ZSRangeSlider onValueChange={onValueChange} onValueChangeEnd={onValueChangeEnd} />);
    await act(() => native().props.onValueChange(change([0.5], [-1])));
    await act(() => native().props.onValueChangeEnd(change([0.5], [-1])));
    expect(onValueChange).not.toHaveBeenCalled();
    expect(onValueChangeEnd).not.toHaveBeenCalled();
  });
});
