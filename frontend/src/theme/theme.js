// CyberTrace design tokens. Every screen reads colours, fonts, spacing and
// radius from here (report NFR-22: tokens, not literal values in screens).
//
// Look: "Slate and sand". Slate #393F50 and blue #435892 for trust, cream
// #F2EEE7 and sand #BCAA8A for warmth. Light (cream) is the default; dark is
// the same palette on deep slate. Risk colours are muted terracotta / ochre /
// green so they sit with the sand. All text pairs meet WCAG AA (4.5:1).
import { createContext, createElement, useContext, useEffect, useMemo, useState } from 'react';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const light = {
  mode: 'light',
  bg: '#F2EEE7',           // cream
  card: '#FFFFFF',
  cardAlt: '#EAE4D9',
  border: '#DDD5C7',
  text: '#393F50',         // slate
  textMuted: '#6B6658',
  primary: '#435892',      // blue: buttons, links, active tab
  onPrimary: '#FFFFFF',
  onPrimaryMuted: '#C9D3EE',
  lime: '#BCAA8A',         // sand highlight: badges, step numbers
  onLime: '#393F50',
  lavender: '#E4E8F3', lavenderInk: '#435892',
  peach: '#F6E4DD',    peachInk: '#A3402C',
  mint: '#E2EEE6',     mintInk: '#2F6B4F',
  sky: '#E4E8F3',      skyInk: '#435892',
  danger: '#A3402C',
  overlay: 'rgba(57, 63, 80, 0.45)',
  risk: {
    LOW:      { fg: '#2F6B4F', bg: '#E2EEE6', icon: 'shield-checkmark' },
    MEDIUM:   { fg: '#7E5A12', bg: '#F4EAD3', icon: 'alert-circle' },
    HIGH:     { fg: '#A3402C', bg: '#F6E4DD', icon: 'warning' },
    CRITICAL: { fg: '#8E2A3B', bg: '#F3DCE0', icon: 'flame' },
  },
};

// Dark: the same palette on deep slate, with sand as the main accent.
const dark = {
  mode: 'dark',
  bg: '#2B303D',
  card: '#393F50',
  cardAlt: '#444B5F',
  border: '#4A5166',
  text: '#F2EEE7',
  textMuted: '#C2BCB0',
  primary: '#BCAA8A',
  onPrimary: '#2B303D',
  onPrimaryMuted: '#6E6450',
  lime: '#BCAA8A',
  onLime: '#2B303D',
  lavender: '#444B5F', lavenderInk: '#C9D3EE',
  peach: '#444B5F',    peachInk: '#F5B4A3',
  mint: '#444B5F',     mintInk: '#9FD3B5',
  sky: '#444B5F',      skyInk: '#C9D3EE',
  danger: '#F0A08C',
  overlay: 'rgba(0, 0, 0, 0.6)',
  risk: {
    LOW:      { fg: '#9FD3B5', bg: '#35463F', icon: 'shield-checkmark' },
    MEDIUM:   { fg: '#E8C87E', bg: '#4A4330', icon: 'alert-circle' },
    HIGH:     { fg: '#F0A08C', bg: '#4E3934', icon: 'warning' },
    CRITICAL: { fg: '#F2939F', bg: '#503038', icon: 'flame' },
  },
};

// Hero areas (landing, auth and scan headers): slate in both modes.
export const brand = {
  hero: '#393F50',
  heroText: '#F2EEE7',
  heroMuted: '#C9D3EE',
  heroField: '#444B5F',
  accent: '#BCAA8A',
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

// v3: new palette, light by default (a saved choice from the old theme is ignored).
const STORAGE_KEY = 'cybertrace:theme:v3';
const ThemeContext = createContext({ colors: light, setMode: () => {} });

export function ThemeProvider({ children }) {
  const [mode, setModeState] = useState('light');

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
