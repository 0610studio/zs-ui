import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { DropdownMenu, Icon, RNHostView, SelectableDropdownMenuItem, Text } from '@expo/ui/jetpack-compose';
import { fillMaxWidth, width as widthModifier } from '@expo/ui/jetpack-compose/modifiers';
import { useTheme } from '../../context/ThemeContext';
import { PRESS_THROTTLE_INTERVAL, usePreventDoublePress } from '../../model/usePreventDoublePress';
import { NativeHost } from '../../native/NativeHost';
import { useComposeColors } from '../../native/composeColors';
import { MENU_CHECK_ICON, MENU_CHECK_ICON_SIZE } from '../../native/menuIcons';
import { resolveColor } from '../../theme/color';
import { RADIUS } from '../../theme/radius';
import { fontFamilyFor } from '../../theme/typeScale';
import { labelOverhang } from '../ZSTextField/geometry';
import { useFieldMetrics } from '../ZSTextField/useFieldMetrics';
import { SelectField } from './SelectField';
import type { ZSSelectProps } from './types';
import { useSelection } from './useSelection';

export type { ZSSelectOption, ZSSelectProps } from './types';

/** 메뉴 모서리 — 입력 칸(ZSTextField)과 같은 lg */
const MENU_CORNER = RADIUS.lg;

/**
 * Android — ZSTextField 모양 칸을 누르면 칸 폭의 Compose 메뉴가 아래로 열린다.
 * 메뉴는 칸과 같은 모서리, 앱 글꼴. 항목은 M3 Expressive 선택 항목이라 고른 항목에 강조 면과 앞 체크가 붙고,
 * 선택 상태가 TalkBack 에 전달된다. 배경은 menuColor(기본 surface3).
 */
function ZSSelect<T extends string | number = string>({
  label,
  options,
  value,
  defaultValue,
  onValueChange,
  placeholder,
  variant = 'outlined',
  menuColor,
  disabled = false,
  accessibilityLabel,
  accessibilityHint,
  style,
  testID,
}: ZSSelectProps<T>) {
  const { colors, fonts, typography } = useTheme();
  const composeColors = useComposeColors();
  const [selectedIndex, select] = useSelection({ options, value, defaultValue, onValueChange, disabled });
  const [expanded, setExpanded] = useState(false);
  const [fieldWidth, setFieldWidth] = useState(0);
  const open = expanded && !disabled;
  // 연타로 메뉴 열기가 겹치지 않게 ZSPressable 과 같은 300ms 쓰로틀
  const openMenu = usePreventDoublePress(() => setExpanded(true), PRESS_THROTTLE_INTERVAL);
  const selectedLabel = options[selectedIndex]?.label;
  const isPlaceholder = selectedLabel === undefined && placeholder !== undefined;
  const shownText = selectedLabel ?? placeholder ?? '';
  const itemStyle = { fontFamily: fontFamilyFor(fonts, 400), fontSize: typography.body1.fontSize };
  // Compose 호스트는 바깥으로 넘친 것을 잘라, 떠오른 라벨 자리를 호스트 안에 두고 같은 만큼 위로 당긴다 — 칸 크기는 ZSTextField 처럼 테두리까지
  const { lineHeight, labelScale } = useFieldMetrics();
  const labelInset = Math.ceil(labelOverhang(variant, { lineHeight, labelScale }));

  useEffect(() => {
    if (disabled) setExpanded(false);
  }, [disabled]);

  const handleLayout = (event: LayoutChangeEvent) => {
    const next = Math.round(event.nativeEvent.layout.width);
    setFieldWidth((prev) => (prev === next ? prev : next));
  };

  return (
    <View style={[styles.root, style]}>
      <NativeHost matchContents={{ vertical: true }} style={labelInset > 0 ? { marginTop: -labelInset } : undefined}>
        <DropdownMenu
          expanded={open}
          onDismissRequest={() => setExpanded(false)}
          color={resolveColor(colors, menuColor) ?? composeColors.menuContainer}
          cornerRadius={MENU_CORNER}
          modifiers={[fillMaxWidth()]}
        >
          <DropdownMenu.Trigger>
            <RNHostView matchContents={{ vertical: true }} modifiers={[fillMaxWidth()]}>
              <Pressable
                onPress={openMenu}
                onLayout={handleLayout}
                disabled={disabled}
                android_disableSound
                accessibilityRole="combobox"
                accessibilityLabel={accessibilityLabel ?? label}
                accessibilityValue={shownText ? { text: shownText } : undefined}
                accessibilityHint={accessibilityHint}
                accessibilityState={{ disabled, expanded: open }}
                testID={testID}
              >
                <SelectField label={label} text={shownText} isPlaceholder={isPlaceholder} open={open} disabled={disabled} variant={variant} topInset={labelInset} />
              </Pressable>
            </RNHostView>
          </DropdownMenu.Trigger>
          <DropdownMenu.Items>
            {options.map((option, index) => (
              <SelectableDropdownMenuItem
                key={`${index}-${option.value}`}
                selected={index === selectedIndex}
                colors={composeColors.selectableMenuItem}
                // 메뉴 폭을 칸 폭에 맞춘다(M3 exposed dropdown 과 같음)
                modifiers={fieldWidth > 0 ? [widthModifier(fieldWidth)] : undefined}
                onClick={() => {
                  select(index);
                  setExpanded(false);
                }}
              >
                <SelectableDropdownMenuItem.Text>
                  <Text style={itemStyle}>{option.label}</Text>
                </SelectableDropdownMenuItem.Text>
                <SelectableDropdownMenuItem.SelectedLeadingIcon>
                  <Icon source={MENU_CHECK_ICON} size={MENU_CHECK_ICON_SIZE} />
                </SelectableDropdownMenuItem.SelectedLeadingIcon>
              </SelectableDropdownMenuItem>
            ))}
          </DropdownMenu.Items>
        </DropdownMenu>
      </NativeHost>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { alignSelf: 'stretch' },
});

export default ZSSelect;
