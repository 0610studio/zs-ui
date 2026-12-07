import React, { useMemo } from 'react';
import { useControllableState } from '../../model/useControllableState';
import { useUnnamedControlWarning } from '../../native/accessibility';
import { buildScale, defaultFormat, normalizeSingle, resolveMarks, valuesFromNative } from './scale';
import { SliderBody, type NativeSliderChange } from './SliderBody';
import type { ZSSliderProps } from './types';

export type { ZSSliderMark, ZSSliderProps, ZSSliderRange, ZSSliderScaleProps } from './types';

/**
 * One-thumb slider. Continuous without `step` / `values`; snaps to stops (with tick dots and a light haptic per
 * stop) with them. Both platforms run the same native gesture rules — see docs/UiComponent/ZSSlider.
 */
function ZSSlider({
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
  disabled = false,
  accessibilityLabel,
  style,
  testID,
}: ZSSliderProps) {
  const valuesKey = values?.join(',');
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `values` is compared by content
  const scale = useMemo(() => buildScale({ min, max, step, values, lowerLimit, upperLimit }, 'ZSSlider'), [min, max, step, valuesKey, lowerLimit, upperLimit]);
  const format = useMemo(() => formatValue ?? defaultFormat(scale), [formatValue, scale]);
  const resolvedMarks = useMemo(() => resolveMarks(scale, marks, format, 'ZSSlider'), [scale, marks, format]);
  const [current, setCurrent] = useControllableState(value, defaultValue ?? scale.min, onValueChange);
  useUnnamedControlWarning('ZSSlider', undefined, accessibilityLabel);

  const position = normalizeSingle(scale, current);
  const handleChange = ({ positions, stopIndices }: NativeSliderChange) => {
    const [next] = valuesFromNative(scale, positions, stopIndices);
    if (next !== undefined) setCurrent(next);
  };
  const handleChangeEnd = ({ positions, stopIndices }: NativeSliderChange) => {
    const [next] = valuesFromNative(scale, positions, stopIndices);
    if (next !== undefined) onValueChangeEnd?.(next);
  };

  return (
    <SliderBody
      scale={scale}
      positions={[position]}
      format={format}
      marks={resolvedMarks}
      minDistance={0}
      allowCross={false}
      disabled={disabled}
      thumbLabels={[accessibilityLabel ?? '']}
      testID={testID}
      thumbTestIDs={testID ? [`${testID}-thumb`] : []}
      style={style}
      onChange={handleChange}
      onChangeEnd={handleChangeEnd}
    />
  );
}

export default React.memo(ZSSlider);
