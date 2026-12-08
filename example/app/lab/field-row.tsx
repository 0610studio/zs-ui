import { useState } from 'react';
import { PixelRatio, StyleSheet, View, useWindowDimensions } from 'react-native';
import { ZSScreen, ZSSelect, ZSText, ZSTextField, useTheme, type ZSTextFieldVariant } from '@0610studio/zs-ui';
import ScreenHeader from '../../src/ui/ScreenHeader';

const VARIANTS: ZSTextFieldVariant[] = ['outlined', 'inbox', 'underline'];
const UNITS = [
  { label: '정', value: 'tablet' },
  { label: 'ml', value: 'ml' },
];

/** ZSTextField·ZSSelect 를 한 줄에 — 칸 상자(색 면)가 테두리까지라 두 칸 테두리가 맞고, outlined 라벨만 면 위로 나와야 한다 */
export default function LabFieldRow() {
  const { colors } = useTheme();
  const { fontScale } = useWindowDimensions();
  const [unit, setUnit] = useState('tablet');

  return (
    <>
      <ScreenHeader title="Field Row" />
      <ZSScreen style={[styles.container, { backgroundColor: colors.surface1 }]}>
        <ZSText variant="label" color="textSecondary" testID="field-row-env">{`fontScale ${fontScale.toFixed(3)} · px ${PixelRatio.get()}`}</ZSText>
        {VARIANTS.map((variant) => (
          <View key={variant} style={styles.block}>
            <ZSText variant="label" color="textSecondary">{variant}</ZSText>
            <View style={[styles.row, { backgroundColor: colors.primaryContainer }]} testID={`field-row-${variant}`}>
              <ZSTextField variant={variant} label="양" defaultValue="1" style={styles.value} />
              <ZSSelect variant={variant} label="단위" options={UNITS} value={unit} onValueChange={setUnit} style={styles.unit} />
            </View>
          </View>
        ))}
      </ZSScreen>
    </>
  );
}

const styles = StyleSheet.create({
  container: { gap: 24, paddingTop: 24, paddingBottom: 48, paddingHorizontal: 20 },
  block: { gap: 24 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  value: { flexGrow: 1, flexShrink: 1 },
  unit: { width: 132 },
});
