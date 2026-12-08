import { useWindowDimensions, type TextStyle } from 'react-native';
import { useTheme } from '../../context/ThemeContext';
import { capFontScale } from '../../theme/fontScale';

function numberStyle(style: TextStyle, key: 'fontSize' | 'lineHeight', fallback: number): number {
  const value = style[key];
  return typeof value === 'number' ? value : fallback;
}

/** 칸 글자·라벨 크기 — ZSTextField 와 그 모양을 빌려 그리는 ZSSelect 가 같은 값을 쓴다 */
export function useFieldMetrics(maxFontSizeMultiplier?: number) {
  const { typography, maxFontSizeMultiplier: appMaxFontSizeMultiplier } = useTheme();
  const { fontScale = 1 } = useWindowDimensions();
  const maxMultiplier = maxFontSizeMultiplier ?? appMaxFontSizeMultiplier;
  const fontSize = numberStyle(typography.body1, 'fontSize', 16);
  const scale = capFontScale(fontScale, maxMultiplier);
  const lineHeight = numberStyle(typography.body1, 'lineHeight', fontSize * 1.4) * scale;
  const labelScale = numberStyle(typography.caption, 'fontSize', 12) / fontSize;
  const labelLineHeight = numberStyle(typography.caption, 'lineHeight', 16) * scale;
  return { maxMultiplier, fontSize, scale, lineHeight, labelScale, labelLineHeight };
}
