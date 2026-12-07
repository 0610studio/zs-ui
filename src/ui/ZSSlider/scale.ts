import type { ZSSliderMark, ZSSliderScaleProps } from './types';

/**
 * Value math shared by ZSSlider and ZSRangeSlider. Native views work in track positions (0 at the start, 1 at the
 * end) and send back positions and stop indices; this module turns values into positions and back.
 * The native gesture code (ZSSliderView.kt / ZSSliderView.swift) follows the same rules for limits, stops and
 * `minDistance`.
 */
export interface SliderScale {
  min: number;
  max: number;
  /** Stop values, ascending. `null` when continuous. */
  stopValues: number[] | null;
  /** Track positions of `stopValues`. */
  stopPositions: number[] | null;
  /** `linear`: positions follow values (continuous, `step`). `even`: equal spacing (`values`). */
  layout: 'linear' | 'even';
  /** Track positions the thumbs may reach, from `lowerLimit` / `upperLimit`. */
  limit: [number, number];
  decimals: number;
}

const EPS = 1e-9;
/** Beyond this many stops the slider is treated as continuous: the stops could not be told apart anyway. */
export const MAX_STOPS = 2000;
/** Screen reader adjustments on a continuous slider move between tenths of the track. */
const A11Y_GRID = 10;

const clamp = (value: number, low: number, high: number) => Math.min(Math.max(value, low), high);

function decimalsOf(value: number): number {
  if (!Number.isFinite(value)) return 0;
  const text = String(value);
  const exponent = text.indexOf('e-');
  if (exponent >= 0) return Number(text.slice(exponent + 2));
  const dot = text.indexOf('.');
  return dot < 0 ? 0 : text.length - dot - 1;
}

const roundTo = (value: number, decimals: number) => Number(value.toFixed(Math.min(decimals, 12)));

function warn(message: string) {
  if (__DEV__) console.warn(`[zs-ui] ${message}`);
}

export function buildScale(props: Pick<ZSSliderScaleProps, 'min' | 'max' | 'step' | 'values' | 'lowerLimit' | 'upperLimit'>, component: string): SliderScale {
  const values = props.values?.filter(Number.isFinite);
  let scale: SliderScale;
  if (values && values.length > 0) {
    if (props.step !== undefined) warn(`${component}: \`step\` is ignored when \`values\` is set.`);
    if (props.min !== undefined || props.max !== undefined) warn(`${component}: \`min\` and \`max\` are ignored when \`values\` is set.`);
    const stops = Array.from(new Set(values)).sort((a, b) => a - b);
    const last = stops.length - 1;
    scale = {
      min: stops[0]!,
      max: stops[last]!,
      stopValues: stops,
      stopPositions: stops.map((_, index) => (last === 0 ? 0 : index / last)),
      layout: 'even',
      limit: [0, 1],
      decimals: Math.max(...stops.map(decimalsOf)),
    };
  } else {
    let min = props.min ?? 0;
    let max = props.max ?? 1;
    if (max < min) {
      warn(`${component}: \`max\` (${max}) is below \`min\` (${min}); the two are swapped.`);
      [min, max] = [max, min];
    }
    const span = max - min;
    const step = props.step;
    let stopValues: number[] | null = null;
    let decimals = Math.max(decimalsOf(min), decimalsOf(max));
    if (step !== undefined) {
      if (!(step > 0)) {
        warn(`${component}: \`step\` must be above 0; the slider is continuous.`);
      } else if (span / step + 1 > MAX_STOPS) {
        warn(`${component}: \`step\` makes more than ${MAX_STOPS} stops; the slider is continuous.`);
      } else {
        decimals = Math.max(decimalsOf(step), decimalsOf(min));
        const count = Math.floor(span / step + EPS);
        stopValues = Array.from({ length: count + 1 }, (_, index) => roundTo(min + index * step, decimals));
        if (stopValues[stopValues.length - 1]! < max - EPS) stopValues.push(max);
      }
    }
    scale = {
      min,
      max,
      stopValues,
      stopPositions: stopValues ? stopValues.map((value) => (span > 0 ? (value - min) / span : 0)) : null,
      layout: 'linear',
      limit: [0, 1],
      decimals,
    };
  }
  scale.limit = buildLimit(scale, props.lowerLimit, props.upperLimit, component);
  return scale;
}

function buildLimit(scale: SliderScale, lowerLimit: number | undefined, upperLimit: number | undefined, component: string): [number, number] {
  let low = 0;
  let high = 1;
  if (lowerLimit !== undefined && Number.isFinite(lowerLimit)) {
    if (scale.stopValues) {
      const index = scale.stopValues.findIndex((value) => value >= lowerLimit - EPS);
      low = index < 0 ? 1 : scale.stopPositions![index]!;
    } else {
      low = linearPosition(scale, lowerLimit);
    }
  }
  if (upperLimit !== undefined && Number.isFinite(upperLimit)) {
    if (scale.stopValues) {
      let index = -1;
      scale.stopValues.forEach((value, i) => {
        if (value <= upperLimit + EPS) index = i;
      });
      high = index < 0 ? 0 : scale.stopPositions![index]!;
    } else {
      high = linearPosition(scale, upperLimit);
    }
  }
  if (high < low) {
    warn(`${component}: \`upperLimit\` is below \`lowerLimit\`; the limits are ignored.`);
    return [0, 1];
  }
  return [low, high];
}

function linearPosition(scale: SliderScale, value: number) {
  const span = scale.max - scale.min;
  return span > 0 ? clamp((value - scale.min) / span, 0, 1) : 0;
}

/** Index of the stop nearest `position`, among stops inside the limits when any are. */
export function nearestStopIndex(scale: SliderScale, position: number): number {
  const positions = scale.stopPositions;
  if (!positions || positions.length === 0) return -1;
  const [low, high] = scale.limit;
  let best = -1;
  let bestDistance = Infinity;
  positions.forEach((stop, index) => {
    if (stop < low - EPS || stop > high + EPS) return;
    const distance = Math.abs(stop - position);
    if (distance < bestDistance - EPS) {
      best = index;
      bestDistance = distance;
    }
  });
  if (best >= 0) return best;
  positions.forEach((stop, index) => {
    const distance = Math.abs(stop - position);
    if (distance < bestDistance - EPS) {
      best = index;
      bestDistance = distance;
    }
  });
  return best;
}

/** The position a thumb settles on: inside the limits and, with stops, on the nearest one. */
export function snapPosition(scale: SliderScale, position: number): number {
  const clamped = clamp(position, scale.limit[0], scale.limit[1]);
  if (!scale.stopPositions) return clamped;
  return scale.stopPositions[nearestStopIndex(scale, clamped)]!;
}

export function valueAtPosition(scale: SliderScale, position: number): number {
  if (scale.stopValues) return scale.stopValues[nearestStopIndex(scale, position)]!;
  return scale.min + clamp(position, 0, 1) * (scale.max - scale.min);
}

/** Track position of `value`: linear when continuous, the nearest stop's otherwise. */
export function positionOfValue(scale: SliderScale, value: number): number {
  if (!scale.stopValues) return linearPosition(scale, value);
  let best = 0;
  let bestDistance = Infinity;
  scale.stopValues.forEach((stop, index) => {
    const distance = Math.abs(stop - value);
    if (distance < bestDistance - EPS) {
      best = index;
      bestDistance = distance;
    }
  });
  return scale.stopPositions![best]!;
}

/** Allowed positions in ascending order: the stops inside the limits, or `null` when continuous. */
function allowedStops(scale: SliderScale): number[] | null {
  if (!scale.stopPositions) return null;
  const [low, high] = scale.limit;
  return scale.stopPositions.filter((stop) => stop >= low - EPS && stop <= high + EPS);
}

/** The highest start position that keeps `end - start >= minDistance`, or `null` when none does. */
export function maxStartFor(scale: SliderScale, endPosition: number, minDistance: number): number | null {
  const endValue = valueAtPosition(scale, endPosition);
  const stops = allowedStops(scale);
  if (stops) {
    for (let index = stops.length - 1; index >= 0; index--) {
      const stop = stops[index]!;
      if (stop <= endPosition + EPS && endValue - valueAtPosition(scale, stop) >= minDistance - EPS) return stop;
    }
    return null;
  }
  const position = Math.min(linearPosition(scale, endValue - minDistance), endPosition);
  return position < scale.limit[0] - EPS ? null : Math.max(position, scale.limit[0]);
}

/** The lowest end position that keeps `end - start >= minDistance`, or `null` when none does. */
export function minEndFor(scale: SliderScale, startPosition: number, minDistance: number): number | null {
  const startValue = valueAtPosition(scale, startPosition);
  const stops = allowedStops(scale);
  if (stops) {
    for (const stop of stops) {
      if (stop >= startPosition - EPS && valueAtPosition(scale, stop) - startValue >= minDistance - EPS) return stop;
    }
    return null;
  }
  const position = Math.max(linearPosition(scale, startValue + minDistance), startPosition);
  return position > scale.limit[1] + EPS ? null : Math.min(position, scale.limit[1]);
}

export function normalizeSingle(scale: SliderScale, value: number | undefined): number {
  return snapPosition(scale, positionOfValue(scale, value ?? scale.min));
}

/** Positions for a range: snapped, in order and `minDistance` apart when the scale allows it. */
export function normalizeRange(scale: SliderScale, start: number, end: number, minDistance: number): [number, number] {
  let low = snapPosition(scale, positionOfValue(scale, Math.min(start, end)));
  let high = snapPosition(scale, positionOfValue(scale, Math.max(start, end)));
  if (minDistance > 0 && valueAtPosition(scale, high) - valueAtPosition(scale, low) < minDistance - EPS) {
    const end2 = minEndFor(scale, low, minDistance);
    if (end2 !== null) {
      high = end2;
    } else {
      const start2 = maxStartFor(scale, high, minDistance);
      if (start2 !== null) low = start2;
    }
  }
  return [low, high];
}

/** Where screen reader adjustments land: every allowed stop, or tenths of the track (plus the limits) when continuous. */
export function accessibilityStops(scale: SliderScale): number[] {
  const stops = allowedStops(scale);
  if (stops) return stops;
  const [low, high] = scale.limit;
  const grid = Array.from({ length: A11Y_GRID + 1 }, (_, index) => index / A11Y_GRID).filter((position) => position > low + EPS && position < high - EPS);
  return [low, ...grid, high].filter((position, index, list) => index === 0 || position - list[index - 1]! > EPS);
}

export function defaultFormat(scale: SliderScale): (value: number) => string {
  if (scale.stopValues) return (value) => String(roundTo(value, scale.decimals));
  const span = scale.max - scale.min;
  return (value) => `${Math.round((span > 0 ? (value - scale.min) / span : 0) * 100)}%`;
}

export interface ResolvedMark {
  value: number;
  label: string;
  position: number;
}

export function resolveMarks(scale: SliderScale, marks: boolean | ZSSliderMark[] | undefined, format: (value: number) => string, component: string): ResolvedMark[] {
  if (!marks) return [];
  if (marks === true) {
    const values = scale.stopValues ?? (scale.max > scale.min ? [scale.min, scale.max] : [scale.min]);
    return values.map((value) => ({ value, label: format(value), position: positionOfValue(scale, value) }));
  }
  const resolved: ResolvedMark[] = [];
  for (const mark of marks) {
    if (!Number.isFinite(mark.value) || mark.value < scale.min - EPS || mark.value > scale.max + EPS) {
      warn(`${component}: mark ${mark.value} is outside the scale and is not drawn.`);
      continue;
    }
    if (scale.layout === 'even') {
      const index = scale.stopValues!.findIndex((value) => Math.abs(value - mark.value) <= EPS);
      if (index < 0) {
        warn(`${component}: mark ${mark.value} is not one of \`values\` and is not drawn.`);
        continue;
      }
      resolved.push({ ...mark, position: scale.stopPositions![index]! });
    } else {
      resolved.push({ ...mark, position: linearPosition(scale, mark.value) });
    }
  }
  return resolved;
}

/** Values for positions the native view sent: the stop's own value when it sent a stop index. */
export function valuesFromNative(scale: SliderScale, positions: number[], stopIndices: number[] | undefined): number[] {
  return positions.map((position, thumb) => {
    const index = stopIndices?.[thumb] ?? -1;
    if (scale.stopValues && index >= 0 && index < scale.stopValues.length) return scale.stopValues[index]!;
    return valueAtPosition(scale, position);
  });
}

export const samePosition = (a: number, b: number) => Math.abs(a - b) <= EPS;
