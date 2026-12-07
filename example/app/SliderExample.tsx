import { useState } from 'react';
import { StyleSheet } from 'react-native';
import { ZSScreen, ZSSlider, ZSText } from '@0610studio/zs-ui';
import Section from '../src/ui/kit/Section';
import { PAGE_CONTENT } from '../src/ui/kit/layout';
import ScreenHeader from '../src/ui/ScreenHeader';

const months = (value: number) => `${value}개월`;
const percent = (value: number) => `${Math.round(value)}%`;
const VOLUME_MARKS = [
  { value: 0, label: '조용히' },
  { value: 50, label: '보통' },
  { value: 100, label: '크게' },
];

function Value({ testID, children }: { testID: string; children: string }) {
  return (
    <ZSText variant="caption" color="textSecondary" testID={testID}>
      {children}
    </ZSText>
  );
}

export default function SliderExample() {
  const [volume, setVolume] = useState(0.4);
  const [stepMonths, setStepMonths] = useState(3);
  const [unevenMonths, setUnevenMonths] = useState(6);
  const [loudness, setLoudness] = useState(50);
  const [limited, setLimited] = useState(50);
  const [committed, setCommitted] = useState<number | null>(null);

  return (
    <>
      <ScreenHeader title="ZSSlider" />
      <ZSScreen backgroundColor="background" style={styles.container}>
        <Section label="연속 — 볼륨처럼 걸리는 곳 없음" gap={8}>
          <ZSSlider value={volume} onValueChange={setVolume} accessibilityLabel="볼륨" testID="slider-volume" />
          <Value testID="slider-volume-value">{`볼륨 ${Math.round(volume * 100)}%`}</Value>
        </Section>

        <Section label="고른 칸 — step (1~6개월)" gap={8}>
          <ZSSlider min={1} max={6} step={1} value={stepMonths} onValueChange={setStepMonths} marks formatValue={months} accessibilityLabel="기간" testID="slider-step" />
          <Value testID="slider-step-value">{`기간 ${months(stepMonths)}`}</Value>
        </Section>

        <Section label="고르지 않은 칸 — values (1·3·6·12개월)" gap={8}>
          <ZSSlider values={[1, 3, 6, 12]} value={unevenMonths} onValueChange={setUnevenMonths} marks formatValue={months} accessibilityLabel="약정 기간" testID="slider-values" />
          <Value testID="slider-values-value">{`약정 ${months(unevenMonths)}`}</Value>
        </Section>

        <Section label="칸 이름 목록 — 연속에 이름만" gap={8}>
          <ZSSlider min={0} max={100} value={loudness} onValueChange={setLoudness} marks={VOLUME_MARKS} formatValue={percent} accessibilityLabel="크기" testID="slider-marks" />
          <Value testID="slider-marks-value">{`크기 ${percent(loudness)}`}</Value>
        </Section>

        <Section label="끌 수 있는 한계 — 20~80 (트랙은 0~100)" gap={8}>
          <ZSSlider min={0} max={100} step={10} lowerLimit={20} upperLimit={80} value={limited} onValueChange={setLimited} marks accessibilityLabel="한계" testID="slider-limit" />
          <Value testID="slider-limit-value">{`값 ${limited}`}</Value>
        </Section>

        <Section label="비활성" gap={8}>
          <ZSSlider value={0.6} disabled accessibilityLabel="비활성 슬라이더" testID="slider-disabled" />
          <ZSSlider values={[1, 3, 6, 12]} value={3} disabled marks formatValue={months} accessibilityLabel="비활성 기간" />
        </Section>

        <Section label="비제어 · onValueChangeEnd" gap={8}>
          <ZSSlider defaultValue={30} min={0} max={100} step={5} onValueChangeEnd={setCommitted} accessibilityLabel="비제어" testID="slider-uncontrolled" />
          <Value testID="slider-uncontrolled-value">{committed === null ? '손을 떼면 값이 여기에 남습니다' : `놓은 값 ${committed}`}</Value>
        </Section>
      </ZSScreen>
    </>
  );
}

const styles = StyleSheet.create({
  container: PAGE_CONTENT,
});
