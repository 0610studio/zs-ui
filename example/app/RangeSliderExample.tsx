import { useState } from 'react';
import { StyleSheet } from 'react-native';
import { ZSRangeSlider, ZSScreen, ZSText, type ZSSliderRange } from '@0610studio/zs-ui';
import Section from '../src/ui/kit/Section';
import { PAGE_CONTENT } from '../src/ui/kit/layout';
import ScreenHeader from '../src/ui/ScreenHeader';

const months = (value: number) => `${value}개월`;
const won = (value: number) => (value === 0 ? '0원' : `${value / 10000}만원`);
const MONTH_MARKS = [
  { value: 1, label: '1개월' },
  { value: 6, label: '6개월' },
  { value: 12, label: '12개월' },
];

function Value({ testID, children }: { testID: string; children: string }) {
  return (
    <ZSText variant="caption" color="textSecondary" testID={testID}>
      {children}
    </ZSText>
  );
}

const show = (range: ZSSliderRange, format: (value: number) => string = String) => `${format(range.start)} ~ ${format(range.end)}`;

export default function RangeSliderExample() {
  const [overlap, setOverlap] = useState<ZSSliderRange>({ start: 50, end: 50 });
  const [period, setPeriod] = useState<ZSSliderRange>({ start: 3, end: 6 });
  const [hours, setHours] = useState<ZSSliderRange>({ start: 9, end: 18 });
  const [price, setPrice] = useState<ZSSliderRange>({ start: 10000, end: 50000 });
  const [limited, setLimited] = useState<ZSSliderRange>({ start: 30, end: 70 });
  const [committed, setCommitted] = useState<ZSSliderRange | null>(null);

  return (
    <>
      <ScreenHeader title="ZSRangeSlider" />
      <ZSScreen backgroundColor="background" style={styles.container}>
        <Section label="겹침 허용 (기본) — 겹친 손잡이는 끄는 방향으로" gap={8}>
          <ZSRangeSlider min={0} max={100} step={1} value={overlap} onValueChange={setOverlap} onValueChangeEnd={setCommitted} accessibilityLabel="겹침" testID="range-overlap" />
          <Value testID="range-overlap-value">{show(overlap)}</Value>
          <Value testID="range-overlap-committed">{committed ? `놓은 값 ${show(committed)}` : '손을 떼면 값이 여기에 남습니다'}</Value>
        </Section>

        <Section label="최소 간격 — minDistance 2개월" gap={8}>
          <ZSRangeSlider min={1} max={12} step={1} minDistance={2} value={period} onValueChange={setPeriod} marks={MONTH_MARKS} formatValue={months} accessibilityLabel="기간" testID="range-distance" />
          <Value testID="range-distance-value">{show(period, months)}</Value>
        </Section>

        <Section label="교차 허용 — allowCross (시간대)" gap={8}>
          <ZSRangeSlider min={0} max={24} step={1} allowCross value={hours} onValueChange={setHours} formatValue={(v) => `${v}시`} accessibilityLabel="시간대" testID="range-cross" />
          <Value testID="range-cross-value">{show(hours, (v) => `${v}시`)}</Value>
        </Section>

        <Section label="고르지 않은 칸 — values + 칸 이름" gap={8}>
          <ZSRangeSlider values={[0, 10000, 30000, 50000, 100000]} value={price} onValueChange={setPrice} marks formatValue={won} accessibilityLabel="가격" testID="range-values" />
          <Value testID="range-values-value">{show(price, won)}</Value>
        </Section>

        <Section label="끌 수 있는 한계 — 10~90 (트랙은 0~100)" gap={8}>
          <ZSRangeSlider min={0} max={100} lowerLimit={10} upperLimit={90} value={limited} onValueChange={setLimited} formatValue={(v) => `${Math.round(v)}`} accessibilityLabel="한계" testID="range-limit" />
          <Value testID="range-limit-value">{show(limited, (v) => `${Math.round(v)}`)}</Value>
        </Section>

        <Section label="비활성" gap={8}>
          <ZSRangeSlider value={{ start: 0.2, end: 0.7 }} disabled accessibilityLabel="비활성 범위" testID="range-disabled" />
        </Section>
      </ZSScreen>
    </>
  );
}

const styles = StyleSheet.create({
  container: PAGE_CONTENT,
});
