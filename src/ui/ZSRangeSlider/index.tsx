import React, { useEffect, useMemo } from 'react';
import { useTheme } from '../../context/ThemeContext';
import { useControllableState } from '../../model/useControllableState';
import { buildScale, defaultFormat, normalizeRange, resolveMarks, valuesFromNative } from '../ZSSlider/scale';
import { SliderBody, type NativeSliderChange } from '../ZSSlider/SliderBody';
import type { ZSRangeSliderProps, ZSSliderRange } from '../ZSSlider/types';

export type { ZSRangeSliderProps, ZSSliderMark, ZSSliderRange } from '../ZSSlider/types';

/**
 * Two-thumb slider. Thumbs may share a value; when they overlap, the first movement picks the thumb (towards the
 * start moves the start thumb). `minDistance` keeps them apart, `allowCross` lets a thumb pass the other one.
 */
function ZSRangeSlider({
  value,
  defaultValue,
  onValueChange,
  onValueChangeEnd,
  min,
  max,
  step,
  values,
  lowerLimit,
  upperLimit,
  marks,
  formatValue,
  minDistance = 0,
  allowCross = false,
  disabled = false,
  accessibilityLabel,
  startAccessibilityLabel,
  endAccessibilityLabel,
  style,
  testID,
}: ZSRangeSliderProps) {
  const { accessibilityLabels } = useTheme();
  const valuesKey = values?.join(',');
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `values` is compared by content
  const scale = useMemo(() => buildScale({ min, max, step, values, lowerLimit, upperLimit }, 'ZSRangeSlider'), [min, max, step, valuesKey, lowerLimit, upperLimit]);
  const format = useMemo(() => formatValue ?? defaultFormat(scale), [formatValue, scale]);
  const resolvedMarks = useMemo(() => resolveMarks(scale, marks, format, 'ZSRangeSlider'), [scale, marks, format]);
  const distance = Number.isFinite(minDistance) ? Math.max(minDistance, 0) : 0;
  const crossing = allowCross && distance === 0;
  const [current, setCurrent] = useControllableState<ZSSliderRange>(value, defaultValue ?? { start: scale.min, end: scale.max }, onValueChange);

  useEffect(() => {
    if (__DEV__ && allowCross && distance > 0) console.warn('[zs-ui] ZSRangeSlider: `allowCross` has no effect while `minDistance` is above 0.');
  }, [allowCross, distance]);

  const positions = normalizeRange(scale, current.start, current.end, distance);
  const toRange = ({ positions: native, stopIndices }: NativeSliderChange): ZSSliderRange | undefined => {
    const [start, end] = valuesFromNative(scale, native, stopIndices);
    return start === undefined || end === undefined ? undefined : { start: Math.min(start, end), end: Math.max(start, end) };
  };
  const handleChange = (change: NativeSliderChange) => {
    const next = toRange(change);
    if (next) setCurrent(next);
  };
  const handleChangeEnd = (change: NativeSliderChange) => {
    const next = toRange(change);
    if (next) onValueChangeEnd?.(next);
  };
  const name = (thumb: string) => (accessibilityLabel ? `${accessibilityLabel}, ${thumb}` : thumb);

  return (
    <SliderBody
      scale={scale}
      positions={positions}
      format={format}
      marks={resolvedMarks}
      minDistance={distance}
      allowCross={crossing}
      disabled={disabled}
      thumbLabels={[name(startAccessibilityLabel ?? accessibilityLabels.rangeStart), name(endAccessibilityLabel ?? accessibilityLabels.rangeEnd)]}
      testID={testID}
      thumbTestIDs={testID ? [`${testID}-start`, `${testID}-end`] : []}
      style={style}
      onChange={handleChange}
      onChangeEnd={handleChangeEnd}
    />
  );
}

export default React.memo(ZSRangeSlider);
