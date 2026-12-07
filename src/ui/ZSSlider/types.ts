import type { StyleProp, ViewStyle } from 'react-native';

/** A label drawn under the track at `value`. */
export interface ZSSliderMark {
  value: number;
  label: string;
}

/**
 * The scale both sliders share.
 * - Continuous (volume): no `step` and no `values`.
 * - Even stops (1, 2, 3 months): `step`, from `min` to `max`.
 * - Uneven stops (1, 3, 6, 12 months): `values`, drawn at equal spacing. `min`, `max` and `step` are then ignored.
 */
export interface ZSSliderScaleProps {
  /** @default 0 */
  min?: number;
  /** @default 1 */
  max?: number;
  /** Stop size from `min`. `max` is always the last stop, even when `max - min` is not a multiple of `step`. */
  step?: number;
  /** The only values the slider can take, at equal spacing on the track. */
  values?: number[];
  /** The lowest value a thumb can be dragged to. The track still runs from `min`. */
  lowerLimit?: number;
  /** The highest value a thumb can be dragged to. The track still runs to `max`. */
  upperLimit?: number;
  /** `true` labels every stop (continuous: `min` and `max`) with `formatValue`. A list labels only those values. */
  marks?: boolean | ZSSliderMark[];
  /** Text for a value, read by screen readers and used by `marks: true`. Default: the stop's number, or a percentage when continuous. */
  formatValue?: (value: number) => string;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export interface ZSSliderProps extends ZSSliderScaleProps {
  value?: number;
  /** @default min (or the first of `values`) */
  defaultValue?: number;
  onValueChange?: (value: number) => void;
  /** Once per drag, tap or screen reader adjustment. */
  onValueChangeEnd?: (value: number) => void;
  /** The slider's name for screen readers. */
  accessibilityLabel?: string;
}

export interface ZSSliderRange {
  start: number;
  end: number;
}

export interface ZSRangeSliderProps extends ZSSliderScaleProps {
  value?: ZSSliderRange;
  /** @default the whole scale */
  defaultValue?: ZSSliderRange;
  onValueChange?: (range: ZSSliderRange) => void;
  /** Once per drag, tap or screen reader adjustment. */
  onValueChangeEnd?: (range: ZSSliderRange) => void;
  /**
   * The least `end - start`, in value units. `0` lets both thumbs sit on the same value.
   * @default 0
   */
  minDistance?: number;
  /**
   * A dragged thumb passes the other one instead of stopping at it, and the two swap roles.
   * Has no effect while `minDistance` is above 0.
   * @default false
   */
  allowCross?: boolean;
  /** Prefixed to both thumb names for screen readers, such as "Price". */
  accessibilityLabel?: string;
  /** @default accessibilityLabels.rangeStart */
  startAccessibilityLabel?: string;
  /** @default accessibilityLabels.rangeEnd */
  endAccessibilityLabel?: string;
}
