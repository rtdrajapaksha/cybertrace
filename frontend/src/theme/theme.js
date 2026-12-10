// CyberTrace design tokens. Every screen reads colours, fonts, spacing and
// radius from here (report NFR-22: tokens, not literal values in screens).
//
// Look: "hacker terminal" green in both modes. Dark = near-black with neon
// green; light = the same brand on a pale green-white, with a deeper green
// so text and buttons stay readable (all text pairs meet WCAG AA, 4.5:1).
import { createContext, createElement, useContext, useEffect, useMemo, useState } from 'react';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const light = {
  mode: 'light',
  bg: '#F2F7F4',           // pale green-white
  card: '#FFFFFF',
  cardAlt: '#E9F2EC',
  border: '#D3E3D9',
  text: '#07110D',         // same ink as the dark background
  textMuted: '#4E6B5C',
  primary: '#0B7A3E',      // terminal green, deepened for white backgrounds
  onPrimary: '#FFFFFF',
  onPrimaryMuted: '#B6DCC6',
  lime: '#39FF88',         // same neon as dark mode, for badges and step dots
  onLime: '#07110D',
  // Same idea as dark mode: one soft green chip, coloured ink.
  lavender: '#E9F2EC', lavenderInk: '#4B4FC2',
  peach: '#E9F2EC',    peachInk: '#B4471F',
  mint: '#E9F2EC',     mintInk: '#0B7A3E',
  sky: '#E9F2EC',      skyInk: '#1D6296',
  danger: '#C62A47',
  overlay: 'rgba(7, 17, 13, 0.45)',
  risk: {
    LOW:      { fg: '#0B7A3E', bg: '#DDF3E5', icon: 'shield-checkmark' },
    MEDIUM:   { fg: '#8F5A00', bg: '#FBF0D6', icon: 'alert-circle' },
    HIGH:     { fg: '#B4471F', bg: '#FBE6DC', icon: 'warning' },
    CRITICAL: { fg: '#B0213E', bg: '#F9DDE3', icon: 'flame' },
  },
};

// Default look: "hacker terminal" — near-black with neon green.
const dark = {
  mode: 'dark',
  bg: '#07110D',
  card: '#0D1F17',
  cardAlt: '#12291F',
  border: '#1C3A2A',
  text: '#E8FFF2',
  textMuted: '#7FA894',
  primary: '#39FF88',
  onPrimary: '#07110D',
  onPrimaryMuted: '#145A33',
  lime: '#39FF88',
  onLime: '#07110D',
  // Terminal style: no pastel blocks — dark chips with coloured ink.
  lavender: '#12291F', lavenderInk: '#A9B4FF',
  peach: '#12291F',    peachInk: '#FF9B7A',
  mint: '#12291F',     mintInk: '#39FF88',
  sky: '#12291F',      skyInk: '#6CC8FF',
  danger: '#FF5C7A',
  overlay: 'rgba(0, 0, 0, 0.7)',
  risk: {
    LOW:      { fg: '#39FF88', bg: '#0F2E1E', icon: 'shield-checkmark' },
    MEDIUM:   { fg: '#FFC24B', bg: '#2E2610', icon: 'alert-circle' },
    HIGH:     { fg: '#FF8A5C', bg: '#33190F', icon: 'warning' },
    CRITICAL: { fg: '#FF5C7A', bg: '#3A1220', icon: 'flame' },
  },
};

// Hero areas (landing, auth and scan headers): terminal black in both modes.
export const brand = {
  hero: '#07110D',
  heroText: '#E8FFF2',
  heroMuted: '#7FA894',
  heroField: '#0D1F17',
  accent: '#39FF88',
};

export const mono = Platform.select({
  ios: 'Menlo',
  android: 'monospace',
  default: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
});

export const font = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
  extrabold: 'Inter_800ExtraBold',
};

// Type scale from the report (Table 11), sizes in sp.
export const type = {
  display: { fontFamily: font.bold, fontSize: 28, lineHeight: 34 },
  h1: { fontFamily: font.bold, fontSize: 24, lineHeight: 30 },
  h2: { fontFamily: font.semibold, fontSize: 20, lineHeight: 26 },
  h3: { fontFamily: font.semibold, fontSize: 17, lineHeight: 22 },
  body: { fontFamily: font.regular, fontSize: 16, lineHeight: 24 },
  bodyMedium: { fontFamily: font.medium, fontSize: 16, lineHeight: 24 },
  small: { fontFamily: font.regular, fontSize: 14, lineHeight: 20 },
  caption: { fontFamily: font.regular, fontSize: 13, lineHeight: 18 },
  label: { fontFamily: font.semibold, fontSize: 13, lineHeight: 18 },
};

export const space = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 };
export const radius = { card: 20, tile: 16, button: 14, input: 12, pill: 999 };

// Content column: full width on phones, centred and capped on tablets/laptops
// so forms and cards don't stretch across a wide window.
export const contentColumn = { width: '100%', maxWidth: 560, alignSelf: 'center' };

const STORAGE_KEY = 'cybertrace:theme:v2';
const ThemeContext = createContext({ colors: dark, setMode: () => {} });

export function ThemeProvider({ children }) {
  const [mode, setModeState] = useState('dark');

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((saved) => { if (saved === 'dark' || saved === 'light') setModeState(saved); })
      .catch(() => {});
  }, []);

  const value = useMemo(() => ({
    colors: mode === 'dark' ? dark : light,
    mode,
    setMode: (next) => {
      setModeState(next);
      AsyncStorage.setItem(STORAGE_KEY, next).catch(() => {});
    },
  }), [mode]);

  return createElement(ThemeContext.Provider, { value }, children);
}

export function useTheme() {
  return useContext(ThemeContext);
}
