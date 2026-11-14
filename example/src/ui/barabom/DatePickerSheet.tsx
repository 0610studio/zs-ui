import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { Keyboard, Pressable, StyleSheet, TextInput, View, type TextStyle } from 'react-native';
import DateWheelPicker from '@0610studio/expo-skia-date-wheel-picker';
import { ZSPressable, ZSSegmentedControl, ZSText, useTheme, type DateString, type ShowBottomSheetProps } from '@0610studio/zs-ui';

type InteractionMode = 'select' | 'input';
type HexColor = `#${string}`;

type Props = {
  initialDate: DateString;
  onConfirm: (date: DateString) => void;
};

let lastInteractionMode: InteractionMode = 'select';

/**
 * 선택|입력 전환 — 헤더 오른쪽 전환과 본문이 같이 본다. 바꾸기 직전에 본문이 값을 옮긴다(휠 날짜 ↔ 숫자 8자리).
 */
interface ModeStore {
  get: () => InteractionMode;
  subscribe: (listener: () => void) => () => void;
  change: (next: InteractionMode) => void;
  onBeforeChange: (handler: (next: InteractionMode) => void) => () => void;
}

function createModeStore(initial: InteractionMode): ModeStore {
  let mode = initial;
  let beforeChange: ((next: InteractionMode) => void) | undefined;
  const listeners = new Set<() => void>();
  return {
    get: () => mode,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    change: (next) => {
      if (next === mode) return;
      beforeChange?.(next);
      mode = next;
      lastInteractionMode = next;
      listeners.forEach((listener) => listener());
    },
    onBeforeChange: (handler) => {
      beforeChange = handler;
      return () => {
        if (beforeChange === handler) beforeChange = undefined;
      };
    },
  };
}

const pad2 = (n: number): string => String(n).padStart(2, '0');
const toDateString = (date: Date): DateString => `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}` as DateString;
const fromDateString = (value: DateString): Date => {
  const [y, m, d] = value.split('-').map(Number);
  return new Date(y, m - 1, d);
};

const sanitizeDigits = (text: string): string => text.replace(/[^0-9]/g, '').slice(0, 8);

const parseDateDigits = (digits: string): Date | null => {
  if (!/^\d{8}$/.test(digits)) return null;
  const y = Number(digits.slice(0, 4));
  const m = Number(digits.slice(4, 6));
  const d = Number(digits.slice(6, 8));
  const date = new Date(y, m - 1, d);
  return date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d ? date : null;
};

const toDigits = (date: Date): string => toDateString(date).replace(/-/g, '');

const MODE_OPTIONS: { label: string; value: InteractionMode }[] = [
  { label: '선택', value: 'select' },
  { label: '입력', value: 'input' },
];

const DATE_SHEET_TITLE = '날짜';

/**
 * 날짜 고르기 시트 — showBottomSheet 에 그대로 넘긴다. 제목 '날짜' 오른쪽에 선택|입력 전환을 두고(헤더 줄에서 시트를 끈다),
 * 본문은 휠 또는 숫자 입력과 확인 버튼이다.
 */
export function datePickerSheet(props: Props): ShowBottomSheetProps {
  const store = createModeStore(lastInteractionMode);
  return {
    header: DATE_SHEET_TITLE,
    headerRight: <ModeSwitch store={store} />,
    component: <DatePickerSheet {...props} store={store} />,
  };
}

function ModeSwitch({ store }: { store: ModeStore }) {
  const mode = useSyncExternalStore(store.subscribe, store.get, store.get);
  const change = (next: InteractionMode) => {
    Keyboard.dismiss();
    store.change(next);
  };
  return <ZSSegmentedControl options={MODE_OPTIONS} value={mode} onValueChange={change} fullWidth={false} testID="date-picker-mode" />;
}

function DatePickerSheet({ initialDate, onConfirm, store }: Props & { store: ModeStore }) {
  const { colors, mode, typography } = useTheme();
  const interactionMode = useSyncExternalStore(store.subscribe, store.get, store.get);
  const [date, setDate] = useState<Date>(() => fromDateString(initialDate));
  const [inputDate, setInputDate] = useState<string>(() => initialDate.replace(/-/g, ''));
  const [errorMessage, setErrorMessage] = useState('');
  const latest = useRef({ date, inputDate });
  latest.current = { date, inputDate };

  const fontFamily = useMemo(() => (StyleSheet.flatten(typography.subtitle2) as TextStyle | undefined)?.fontFamily, [typography]);

  useEffect(
    () =>
      store.onBeforeChange((next) => {
        if (next === 'select') {
          const parsed = parseDateDigits(latest.current.inputDate);
          if (parsed) setDate(parsed);
          setErrorMessage('');
        } else {
          setInputDate(toDigits(latest.current.date));
        }
      }),
    [store],
  );

  const handleInputChange = useCallback((text: string) => {
    setInputDate(sanitizeDigits(text));
    setErrorMessage('');
  }, []);

  const handleConfirm = useCallback(() => {
    if (interactionMode === 'input') {
      const parsed = parseDateDigits(inputDate);
      if (!parsed) {
        setErrorMessage('날짜 형식이 올바르지 않습니다.');
        return;
      }
      onConfirm(toDateString(parsed));
      return;
    }
    onConfirm(toDateString(date));
  }, [interactionMode, inputDate, date, onConfirm]);

  return (
    <View style={styles.container} testID="date-picker-sheet">
      {interactionMode === 'select' ? (
        <View style={styles.pickerContainer} testID="date-picker-wheel">
          <DateWheelPicker
            date={date}
            onDateChange={setDate}
            mode="date"
            fontFamily={fontFamily}
            allowFontScaling={false}
            fontSize={19}
            rowHeight={37}
            locale="ko"
            activeFontColor={colors.text as HexColor}
            disableFontColor={colors.borderStrong}
          />
        </View>
      ) : (
        <Pressable style={styles.inputContainer} onPress={Keyboard.dismiss} accessible={false}>
          <View style={[styles.inputBox, { borderColor: errorMessage ? colors.error : colors.borderStrong }]}>
            <TextInput
              allowFontScaling={false}
              style={[styles.input, { color: colors.text, fontFamily }]}
              placeholder="YYYYMMDD"
              maxLength={8}
              placeholderTextColor={colors.borderStrong}
              keyboardType="number-pad"
              selectTextOnFocus
              value={inputDate}
              onChangeText={handleInputChange}
              testID="date-picker-input"
            />
          </View>
          <ZSText allowFontScaling={false} variant="label" color="textSecondary" style={styles.hint}>
            날짜는 숫자 8자리로 입력해주세요. (예: 20261015)
          </ZSText>
        </Pressable>
      )}

      {!!errorMessage && (
        <ZSText variant="overline" style={[styles.error, { color: colors.error }]} testID="date-picker-error">
          {errorMessage}
        </ZSText>
      )}

      <ZSPressable
        onPress={handleConfirm}
        pressedColor="transparent"
        accessibilityRole="button"
        accessibilityLabel="확인"
        testID="date-picker-confirm"
        style={[styles.confirm, { backgroundColor: errorMessage ? colors.surface4 : colors.primary }]}
      >
        <ZSText variant="subtitle1" emphasized color={errorMessage ? 'textSecondary' : 'onPrimary'}>확인</ZSText>
      </ZSPressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { width: '100%' },
  pickerContainer: { width: '100%', alignItems: 'center', justifyContent: 'center' },
  inputContainer: { width: '100%', alignItems: 'center', gap: 5, marginTop: 5 },
  inputBox: { width: '100%', height: 80, borderWidth: 1, borderRadius: 14, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 10, marginTop: 5 },
  input: { fontSize: 20, width: '100%', height: '100%', textAlign: 'center', letterSpacing: 4 },
  hint: { width: '100%', paddingLeft: 10 },
  error: { paddingLeft: 10, marginTop: 8 },
  confirm: { marginTop: 20, marginBottom: 5, paddingVertical: 13, borderRadius: 12, alignItems: 'center', justifyContent: 'center', width: '100%' },
});
