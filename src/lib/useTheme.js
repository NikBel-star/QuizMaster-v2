import { useState, useEffect } from 'react';

const DEFAULTS = {
  dark: true,
  primaryHsl: '265 70% 62%',
  accentHsl: '200 80% 52%',
  angle: 135,
  bgFrom: '#131829',
  bgTo: '#1a1f33',
};

function applyTheme({ dark, primaryHsl, accentHsl, angle, bgFrom, bgTo }) {
  const root = document.documentElement;
  if (dark) {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
  root.style.setProperty('--primary', primaryHsl);
  root.style.setProperty('--ring', primaryHsl);
  root.style.setProperty('--accent', accentHsl);
  const from = bgFrom || (dark ? '#131829' : '#e8e9f0');
  const to = bgTo || (dark ? '#1a1f33' : '#d0d3e8');
  const gradient = `linear-gradient(${angle}deg, ${from} 0%, ${to} 100%)`;
  document.body.style.background = gradient;
  document.body.style.backgroundAttachment = 'fixed';
}

function load() {
  try {
    const stored = localStorage.getItem('app-theme');
    if (stored) return { ...DEFAULTS, ...JSON.parse(stored) };
  } catch {}
  return { ...DEFAULTS };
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

  const update = (partial) => setState({ ..._state, ...partial });

  return { theme, update };
}