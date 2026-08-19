import { useState, useEffect } from 'react';

const DEFAULTS = {
  dark: true,
  primaryHsl: '265 70% 62%',
  accentHsl: '200 80% 52%',
  angle: 135,
  bgFrom: '#083f25ff',
  bgTo: '#749280ff',
  blur: 20,
};

function getLuminance(hex) {
  const color = hex.replace('#', '');
  if (color.length !== 6) return 0.5;
  const r = parseInt(color.substring(0, 2), 16) / 255;
  const g = parseInt(color.substring(2, 4), 16) / 255;
  const b = parseInt(color.substring(4, 6), 16) / 255;
  const a = [r, g, b].map((v) =>
    v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)
  );
  return a[0] * 0.2126 + a[1] * 0.7152 + a[2] * 0.0722;
}

function getContrastSafeForeground(bgFrom) {
  const lum = getLuminance(bgFrom);
  return lum > 0.45 ? '240 10% 3.9%' : '220 20% 95%';
}

function applyTheme({ dark, primaryHsl, accentHsl, bgFrom, blur }) {
  const root = document.documentElement;
  dark ? root.classList.add('dark') : root.classList.remove('dark');

  root.style.setProperty('--primary', primaryHsl);
  root.style.setProperty('--ring', primaryHsl);
  root.style.setProperty('--accent', accentHsl);

  const base = bgFrom || (dark ? '#131829' : '#e8e9f0');

  // ერთი base ფერი — radial vignette იმავე ტონის
  const gradient = `radial-gradient(ellipse at 60% 30%, ${base}cc 0%, ${base} 100%)`;
  document.body.style.background = gradient;
  document.body.style.backgroundAttachment = 'fixed';

  // CSS ცვლადები — ფონის ერთი ფერი
  root.style.setProperty('--bg-base', base);

  const fgColor = getContrastSafeForeground(base);
  const isLight = fgColor === '240 10% 3.9%';

  root.style.setProperty('--foreground', fgColor);
  root.style.setProperty('--card-foreground', fgColor);
  root.style.setProperty('--muted-foreground', isLight ? '240 10% 35%' : '220 10% 70%');
  root.style.setProperty('--border', isLight ? '240 5.9% 90%' : '240 3.7% 15.9%');
  root.style.setProperty('--card-blur', `${blur ?? 20}px`);
  root.style.setProperty('--card-bg', isLight
    ? 'rgba(255, 255, 255, 0.18)'
    : 'rgba(255, 255, 255, 0.05)'
  );
}

function load() {
  try {
    const stored = localStorage.getItem('app-theme');
    if (stored) return { ...DEFAULTS, ...JSON.parse(stored) };
  } catch { }
  return { ...DEFAULTS };
}

function hexToHsl(hex) {
  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h, s, l = (max + min) / 2;
  if (max === min) {
    h = s = 0;
  } else {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = (g - b) / d + (g < b ? 6 : 0); break;
      case g: h = (b - r) / d + 2; break;
      case b: h = (r - g) / d + 4; break;
    }
    h /= 6;
  }
  return { h: Math.round(h * 360), s: Math.round(s * 100), l: Math.round(l * 100) };
}

function hslToHex(h, s, l) {
  s /= 100; l /= 100;
  const k = n => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = n => {
    const color = l - a * Math.max(Math.min(k(n) - 3, 9 - k(n), 1), -1);
    return Math.round(255 * color).toString(16).padStart(2, '0');
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}

// რჩება — color picker-ში bgTo-სთვის (UI არ ტყდება)
export function getHarmoniousColor(hex) {
  const { h, s, l } = hexToHsl(hex);
  const targetH = (h + 40) % 360;
  const targetL = Math.max(8, Math.min(92, l > 50 ? l - 15 : l + 15));
  const targetS = Math.max(20, Math.min(95, s));
  return hslToHex(targetH, targetS, targetL);
}

function save(values) {
  localStorage.setItem('app-theme', JSON.stringify(values));
}

let _listeners = [];
let _state = load();

function setState(next) {
  _state = next;
  save(next);
  applyTheme(next);
  _listeners.forEach((fn) => fn(next));
}

export function useTheme() {
  const [theme, setTheme] = useState(_state);

  useEffect(() => {
    _listeners.push(setTheme);
    applyTheme(_state);
    return () => {
      _listeners = _listeners.filter((fn) => fn !== setTheme);
    };
  }, []);

  const update = (partial) => {
    const next = { ..._state, ...partial };
    // bgTo — UI consistency-სთვის რჩება, მაგრამ ფონზე აღარ მოქმედებს
    if (partial.bgFrom !== undefined && partial.bgTo === undefined) {
      next.bgTo = getHarmoniousColor(partial.bgFrom);
    }
    setState(next);
  };

  return { theme, update };
}