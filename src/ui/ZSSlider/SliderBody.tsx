import { useCallback, useMemo, useState } from 'react';
import { I18nManager, Platform, StyleSheet, View, processColor, type LayoutChangeEvent, type NativeSyntheticEvent, type StyleProp, type ViewProps, type ViewStyle } from 'react-native';
import { requireNativeView } from 'expo';
import { useTheme } from '../../context/ThemeContext';
import { withOpacity, type ThemeColors } from '../../theme/color';
import { OPACITY } from '../../theme/state';
import ZSText from '../ZSText';
import { accessibilityStops, samePosition, valueAtPosition, type ResolvedMark, type SliderScale } from './scale';

/**
 * Track geometry, shared with the native views: both draw the iOS system slider's measures (6pt·dp track, 36×24
 * capsule thumb), so thumb centres start 18 in. Only the touch height follows the platform (iOS 44pt, Android 48dp).
 */
export function sliderMetrics() {
  return Platform.OS === 'ios' ? { height: 44, inset: 18 } : { height: 48, inset: 18 };
}

export interface NativeSliderChange {
  positions: number[];
  stopIndices: number[];
}

interface NativeSliderColors {
  activeTrack?: number;
  inactiveTrack?: number;
  thumb?: number;
  activeTick?: number;
  inactiveTick?: number;
}

interface NativeSliderProps extends ViewProps {
  thumbCount: number;
  positions: number[];
  stops: number[];
  stopValues: number[];
  min: number;
  max: number;
  limits: number[];
  minDistance: number;
  allowCross: boolean;
  haptics: boolean;
  enabled: boolean;
  rtl: boolean;
  colors: NativeSliderColors;
  a11yStops: number[];
  a11yTexts: string[];
  thumbTexts: string[];
  thumbLabels: string[];
  thumbTestIDs: string[];
  onValueChange: (event: NativeSyntheticEvent<NativeSliderChange>) => void;
  onValueChangeEnd: (event: NativeSyntheticEvent<NativeSliderChange>) => void;
}

const NativeSliderView = requireNativeView<NativeSliderProps>('ZsUi', 'ZSSliderView');

/** The thumb is the system slider's white capsule on both platforms, enabled or not. */
const THUMB = '#FFFFFF';

/** Same roles on both platforms. */
export function sliderColors(colors: ThemeColors, disabled: boolean) {
  if (disabled) {
    const content = withOpacity(colors.text, OPACITY.disabled);
    const container = withOpacity(colors.text, OPACITY.disabledBackground);
    return { activeTrack: content, inactiveTrack: container, thumb: THUMB, activeTick: container, inactiveTick: content };
  }
  return { activeTrack: colors.primary, inactiveTrack: colors.surface4, thumb: THUMB, activeTick: colors.surface4, inactiveTick: colors.primary };
}

export interface SliderBodyProps {
  scale: SliderScale;
  positions: number[];
  format: (value: number) => string;
  marks: ResolvedMark[];
  minDistance: number;
  allowCross: boolean;
  disabled: boolean;
  thumbLabels: string[];
  testID?: string;
  thumbTestIDs: string[];
  style?: StyleProp<ViewStyle>;
  onChange: (change: NativeSliderChange) => void;
  onChangeEnd: (change: NativeSliderChange) => void;
}

export function SliderBody({ scale, positions, format, marks, minDistance, allowCross, disabled, thumbLabels, testID, thumbTestIDs, style, onChange, onChangeEnd }: SliderBodyProps) {
  const { colors } = useTheme();
  const nativeColors = useMemo(() => {
    const roles = sliderColors(colors, disabled);
    const result: NativeSliderColors = {};
    for (const key of Object.keys(roles) as (keyof typeof roles)[]) result[key] = processColor(roles[key]) as number | undefined;
    return result;
  }, [colors, disabled]);
  const a11y = useMemo(() => {
    const stops = accessibilityStops(scale);
    return { stops, texts: stops.map((position) => format(valueAtPosition(scale, position))) };
  }, [scale, format]);
  const thumbTexts = positions.map((position) => format(valueAtPosition(scale, position)));
  const metrics = sliderMetrics();
  const [width, setWidth] = useState(0);
  const handleLayout = useCallback((event: LayoutChangeEvent) => {
    const next = event.nativeEvent.layout.width;
    setWidth((previous) => (previous === next ? previous : next));
  }, []);

  return (
    <View style={[styles.container, style]} testID={testID} onLayout={marks.length > 0 ? handleLayout : undefined}>
      <NativeSliderView
        style={{ height: metrics.height }}
        thumbCount={positions.length}
        positions={positions}
        stops={scale.stopPositions ?? []}
        stopValues={scale.stopValues ?? []}
        min={scale.min}
        max={scale.max}
        limits={scale.limit}
        minDistance={minDistance}
        allowCross={allowCross}
        haptics={scale.stopValues !== null}
        enabled={!disabled}
        rtl={I18nManager.isRTL}
        colors={nativeColors}
        a11yStops={a11y.stops}
        a11yTexts={a11y.texts}
        thumbTexts={thumbTexts}
        thumbLabels={thumbLabels}
        thumbTestIDs={thumbTestIDs}
        onValueChange={(event) => onChange(event.nativeEvent)}
        onValueChangeEnd={(event) => onChangeEnd(event.nativeEvent)}
      />
      {/* Remounted when the width changes: after a fold changes the screen density, labels measured before it came
          back truncated on Android (Galaxy Z Fold7 cover → inner) */}
      {marks.length > 0 ? <SliderMarks key={width} marks={marks} width={width} inset={metrics.inset} positions={positions} disabled={disabled} /> : null}
    </View>
  );
}

interface SliderMarksProps {
  marks: ResolvedMark[];
  width: number;
  inset: number;
  positions: number[];
  disabled: boolean;
}

/** Stop names under the track, centred on each stop and kept inside the slider's width. */
function SliderMarks({ marks, width, inset, positions, disabled }: SliderMarksProps) {
  const [labelWidths, setLabelWidths] = useState<Record<string, number>>({});
  const trackWidth = Math.max(width - inset * 2, 0);
  const rtl = I18nManager.isRTL;
  return (
    <View style={styles.marks} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" testID="zs-slider-marks">
      {/* Holds the row's height; the labels are absolutely placed */}
      <ZSText variant="caption" style={styles.spacer}>
        {' '}
      </ZSText>
      {marks.map((mark) => {
        const key = `${mark.value}:${mark.label}`;
        const labelWidth = labelWidths[key];
        const x = inset + (rtl ? 1 - mark.position : mark.position) * trackWidth;
        const left = labelWidth === undefined ? 0 : Math.min(Math.max(x - labelWidth / 2, 0), Math.max(width - labelWidth, 0));
        const selected = positions.some((position) => samePosition(position, mark.position));
        return (
          <ZSText
            key={key}
            variant="caption"
            emphasized={selected && !disabled}
            color={disabled ? 'textSecondary' : selected ? 'text' : 'textSecondary'}
            numberOfLines={1}
            style={[styles.mark, { left, opacity: labelWidth === undefined || width === 0 ? 0 : disabled ? OPACITY.disabled : 1 }]}
            onLayout={(event) => {
              const measured = event.nativeEvent.layout.width;
              setLabelWidths((previous) => (previous[key] === measured ? previous : { ...previous, [key]: measured }));
            }}
          >
            {mark.label}
          </ZSText>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignSelf: 'stretch' },
  marks: { marginTop: 2 },
  spacer: { opacity: 0 },
  mark: { position: 'absolute', top: 0 },
});
