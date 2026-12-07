import {
  MAX_STOPS,
  accessibilityStops,
  buildScale,
  defaultFormat,
  maxStartFor,
  minEndFor,
  nearestStopIndex,
  normalizeRange,
  normalizeSingle,
  positionOfValue,
  resolveMarks,
  snapPosition,
  valueAtPosition,
  valuesFromNative,
} from '../../../ui/ZSSlider/scale';

describe('ZSSlider scale', () => {
  let warn: jest.SpyInstance;
  beforeEach(() => {
    warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  });
  afterEach(() => warn.mockRestore());

  describe('연속 (볼륨처럼 걸리는 곳 없음)', () => {
    it('기본 범위는 0~1 이고 칸이 없다 — 위치와 값이 같은 비율로 움직인다', () => {
      const scale = buildScale({}, 'T');
      expect(scale).toMatchObject({ min: 0, max: 1, stopValues: null, stopPositions: null, layout: 'linear', limit: [0, 1] });
      expect(valueAtPosition(scale, 0.25)).toBe(0.25);
      expect(positionOfValue(scale, 0.75)).toBe(0.75);
      expect(nearestStopIndex(scale, 0.5)).toBe(-1);
    });

    it('min·max 사이로 값을 바꾸고, 범위 밖 값은 끝에 붙인다', () => {
      const scale = buildScale({ min: 10, max: 30 }, 'T');
      expect(valueAtPosition(scale, 0.5)).toBe(20);
      expect(positionOfValue(scale, 25)).toBe(0.75);
      expect(positionOfValue(scale, 99)).toBe(1);
      expect(positionOfValue(scale, -5)).toBe(0);
    });

    it('max 가 min 보다 작으면 바꿔 쓰고 경고한다', () => {
      const scale = buildScale({ min: 5, max: 1 }, 'T');
      expect(scale).toMatchObject({ min: 1, max: 5 });
      expect(warn).toHaveBeenCalledWith(expect.stringContaining('swapped'));
    });

    it('min 과 max 가 같으면 위치는 늘 0 이다', () => {
      const scale = buildScale({ min: 3, max: 3 }, 'T');
      expect(positionOfValue(scale, 3)).toBe(0);
      expect(defaultFormat(scale)(3)).toBe('0%');
    });

    it('기본 문구는 트랙에서의 비율(%)이다', () => {
      const format = defaultFormat(buildScale({ min: 0, max: 200 }, 'T'));
      expect(format(50)).toBe('25%');
      expect(format(200)).toBe('100%');
    });
  });

  describe('고른 칸 (step)', () => {
    it('min 부터 step 마다 칸을 만들고 소수 오차를 남기지 않는다', () => {
      const scale = buildScale({ min: 0, max: 1, step: 0.1 }, 'T');
      expect(scale.stopValues).toEqual([0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1]);
      expect(scale.stopPositions?.[3]).toBe(0.3);
      expect(defaultFormat(scale)(0.3)).toBe('0.3');
    });

    it('max - min 이 step 으로 나누어떨어지지 않아도 max 가 마지막 칸이다 — 마지막 칸만 짧다', () => {
      const scale = buildScale({ min: 0, max: 10, step: 3 }, 'T');
      expect(scale.stopValues).toEqual([0, 3, 6, 9, 10]);
      expect(scale.stopPositions).toEqual([0, 0.3, 0.6, 0.9, 1]);
    });

    it('가장 가까운 칸에 붙고, 그 칸의 값을 돌려준다', () => {
      const scale = buildScale({ min: 1, max: 12, step: 1 }, 'T');
      expect(snapPosition(scale, 0.24)).toBe(scale.stopPositions![3]);
      expect(valueAtPosition(scale, 0.24)).toBe(4);
      expect(positionOfValue(scale, 6.4)).toBe(scale.stopPositions![5]);
    });

    it('step 이 0 이하이거나 칸이 너무 많으면 연속으로 다루고 경고한다', () => {
      expect(buildScale({ step: 0 }, 'T').stopValues).toBeNull();
      expect(buildScale({ min: 0, max: MAX_STOPS, step: 0.5 }, 'T').stopValues).toBeNull();
      expect(warn).toHaveBeenCalledTimes(2);
    });
  });

  describe('고르지 않은 칸 (values)', () => {
    it('값을 정렬·중복 제거하고 트랙에는 같은 간격으로 놓는다', () => {
      const scale = buildScale({ values: [12, 1, 6, 3, 6] }, 'T');
      expect(scale).toMatchObject({ min: 1, max: 12, stopValues: [1, 3, 6, 12], layout: 'even' });
      expect(scale.stopPositions).toEqual([0, 1 / 3, 2 / 3, 1]);
      expect(valueAtPosition(scale, 0.7)).toBe(6);
      expect(positionOfValue(scale, 5)).toBe(2 / 3);
    });

    it('값이 하나뿐이면 그 자리(0)에만 선다', () => {
      const scale = buildScale({ values: [7] }, 'T');
      expect(scale.stopPositions).toEqual([0]);
      expect(normalizeSingle(scale, 100)).toBe(0);
    });

    it('step·min·max 를 함께 주면 무시하고 경고한다', () => {
      buildScale({ values: [1, 2], step: 1, min: 0 }, 'T');
      expect(warn).toHaveBeenCalledWith(expect.stringContaining('`step` is ignored'));
      expect(warn).toHaveBeenCalledWith(expect.stringContaining('`min` and `max` are ignored'));
    });
  });

  describe('끌 수 있는 한계 (lowerLimit·upperLimit)', () => {
    it('연속이면 한계 값의 위치로 막는다 — 트랙은 그대로 min~max', () => {
      const scale = buildScale({ min: 0, max: 100, lowerLimit: 20, upperLimit: 80 }, 'T');
      expect(scale.limit).toEqual([0.2, 0.8]);
      expect(snapPosition(scale, 0.05)).toBe(0.2);
      expect(snapPosition(scale, 0.95)).toBe(0.8);
    });

    it('칸이 있으면 한계 안의 칸으로만 붙는다', () => {
      const scale = buildScale({ values: [1, 3, 6, 12], lowerLimit: 2, upperLimit: 6 }, 'T');
      expect(scale.limit).toEqual([1 / 3, 2 / 3]);
      expect(snapPosition(scale, 0)).toBe(1 / 3);
      expect(snapPosition(scale, 1)).toBe(2 / 3);
    });

    it('values 사이에 걸친 한계라 칸 기준으로 뒤집히면 한계를 무시하고 경고한다', () => {
      const scale = buildScale({ values: [1, 10], lowerLimit: 4, upperLimit: 6 }, 'T');
      expect(scale.limit).toEqual([0, 1]);
      expect(warn).toHaveBeenCalledWith(expect.stringContaining('limits are ignored'));
    });

    it('한계가 마지막 칸을 넘으면 그 칸에 묶인다', () => {
      const scale = buildScale({ values: [1, 10], lowerLimit: 20 }, 'T');
      expect(scale.limit).toEqual([1, 1]);
      expect(nearestStopIndex(scale, 0)).toBe(1);
    });

    it('칸이 있으면 한계는 칸에 맞춰진다 — 두 한계 사이에 칸이 없으면 한계를 무시한다', () => {
      const scale = buildScale({ min: 0, max: 10, step: 5, lowerLimit: 6, upperLimit: 9 }, 'T');
      expect(scale.limit).toEqual([0, 1]);
      expect(warn).toHaveBeenCalledWith(expect.stringContaining('limits are ignored'));
    });

    it('한계 안에 칸이 하나도 없는 scale 이면 가장 가까운 칸을 쓴다(방어)', () => {
      const scale = { ...buildScale({ min: 0, max: 10, step: 5 }, 'T'), limit: [0.6, 0.9] as [number, number] };
      expect(snapPosition(scale, 0.7)).toBe(0.5);
    });

    it('upperLimit 이 lowerLimit 보다 작으면 한계를 무시한다', () => {
      expect(buildScale({ lowerLimit: 0.8, upperLimit: 0.2 }, 'T').limit).toEqual([0, 1]);
    });
  });

  describe('양방향 값 맞추기', () => {
    it('start·end 를 순서대로 맞추고 칸에 붙인다', () => {
      const scale = buildScale({ min: 0, max: 10, step: 1 }, 'T');
      expect(normalizeRange(scale, 7.2, 2.6, 0)).toEqual([0.3, 0.7]);
    });

    it('겹침(같은 값)을 허용한다 — minDistance 0', () => {
      const scale = buildScale({ min: 0, max: 10, step: 1 }, 'T');
      expect(normalizeRange(scale, 5, 5, 0)).toEqual([0.5, 0.5]);
    });

    it('minDistance 보다 가까우면 end 를 밀고, end 가 끝이면 start 를 당긴다', () => {
      const scale = buildScale({ min: 0, max: 10, step: 1 }, 'T');
      expect(normalizeRange(scale, 4, 5, 3)).toEqual([0.4, 0.7]);
      expect(normalizeRange(scale, 9, 10, 3)).toEqual([0.7, 1]);
    });

    it('고르지 않은 칸에서도 값 차이로 간격을 잰다', () => {
      const scale = buildScale({ values: [1, 3, 6, 12] }, 'T');
      expect(normalizeRange(scale, 1, 3, 4)).toEqual([0, 2 / 3]);
      expect(maxStartFor(scale, 1, 7)).toBe(1 / 3);
      expect(minEndFor(scale, 0, 20)).toBeNull();
      expect(maxStartFor(scale, 0, 1)).toBeNull();
    });

    it('연속에서도 값 차이로 막고, 한계 밖이면 null 이다', () => {
      const scale = buildScale({ min: 0, max: 100, lowerLimit: 10, upperLimit: 90 }, 'T');
      expect(maxStartFor(scale, 0.5, 20)).toBeCloseTo(0.3, 6);
      expect(minEndFor(scale, 0.5, 20)).toBeCloseTo(0.7, 6);
      expect(maxStartFor(scale, 0.15, 20)).toBeNull();
      expect(minEndFor(scale, 0.85, 20)).toBeNull();
    });

    it('간격을 지킬 수 없는 scale 이면 그대로 둔다', () => {
      const scale = buildScale({ values: [1, 2] }, 'T');
      expect(normalizeRange(scale, 1, 2, 5)).toEqual([0, 1]);
    });
  });

  describe('스크린 리더 조절 지점', () => {
    it('칸이 있으면 한계 안의 칸들이다', () => {
      expect(accessibilityStops(buildScale({ values: [1, 3, 6, 12], upperLimit: 6 }, 'T'))).toEqual([0, 1 / 3, 2 / 3]);
    });

    it('연속이면 트랙의 10분의 1마다와 한계 끝이다', () => {
      expect(accessibilityStops(buildScale({}, 'T'))).toEqual([0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1]);
      expect(accessibilityStops(buildScale({ min: 0, max: 100, lowerLimit: 15, upperLimit: 42 }, 'T'))).toEqual([0.15, 0.2, 0.3, 0.4, 0.42]);
    });
  });

  describe('칸 이름 (marks)', () => {
    const months = (value: number) => `${value}개월`;

    it('true 면 칸마다 formatValue 로 이름을 단다', () => {
      const scale = buildScale({ values: [1, 3, 6] }, 'T');
      expect(resolveMarks(scale, true, months, 'T')).toEqual([
        { value: 1, label: '1개월', position: 0 },
        { value: 3, label: '3개월', position: 0.5 },
        { value: 6, label: '6개월', position: 1 },
      ]);
    });

    it('연속에서 true 면 양 끝(min·max)에만 단다', () => {
      const scale = buildScale({ min: 0, max: 100 }, 'T');
      expect(resolveMarks(scale, true, String, 'T').map((mark) => mark.position)).toEqual([0, 1]);
      expect(resolveMarks(buildScale({ min: 2, max: 2 }, 'T'), true, String, 'T')).toHaveLength(1);
    });

    it('목록이면 그 값에만 달고, 범위 밖이나 values 에 없는 값은 빼고 경고한다', () => {
      const linear = buildScale({ min: 0, max: 100 }, 'T');
      expect(resolveMarks(linear, [{ value: 25, label: '¼' }, { value: 150, label: 'x' }], String, 'T')).toEqual([{ value: 25, label: '¼', position: 0.25 }]);
      const even = buildScale({ values: [1, 3, 6, 12] }, 'T');
      expect(resolveMarks(even, [{ value: 6, label: '반년' }, { value: 4, label: 'x' }], String, 'T')).toEqual([{ value: 6, label: '반년', position: 2 / 3 }]);
      expect(warn).toHaveBeenCalledTimes(2);
    });

    it('marks 가 없으면 아무것도 없다', () => {
      expect(resolveMarks(buildScale({}, 'T'), undefined, String, 'T')).toEqual([]);
      expect(resolveMarks(buildScale({}, 'T'), false, String, 'T')).toEqual([]);
    });
  });

  describe('네이티브 이벤트 → 값', () => {
    it('칸 번호가 오면 그 칸의 값을, 없으면 위치로 값을 구한다', () => {
      const even = buildScale({ values: [1, 3, 6, 12] }, 'T');
      expect(valuesFromNative(even, [0.66, 1], [2, 3])).toEqual([6, 12]);
      expect(valuesFromNative(even, [0.3], undefined)).toEqual([3]);
      expect(valuesFromNative(buildScale({ min: 0, max: 10 }, 'T'), [0.25], [-1])).toEqual([2.5]);
    });
  });
});
