import { I18nManager } from 'react-native';

// React Native auto-flips layout (logical start/end, flexDirection) under RTL,
// but it does NOT mirror the glyphs inside directional icons (chevrons, arrows,
// back/next, list ">" indicators). I18nManager.isRTL is fixed for the JS
// session (a locale change forces a reload), so a module-level constant is
// correct and cheap.
export const isRTL: boolean = I18nManager.isRTL;

// Style that horizontally mirrors a directional icon when the layout is RTL.
// Apply to chevrons/arrows/etc.; do NOT apply to direction-neutral glyphs.
export const rtlFlipStyle: { transform: [{ scaleX: -1 }] } | undefined = isRTL
  ? { transform: [{ scaleX: -1 }] }
  : undefined;
