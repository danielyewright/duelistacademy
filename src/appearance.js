import {useEffect, useState} from 'react';

const preferenceKey = 'duelist-academy:appearance';
const validPreferences = ['system', 'light', 'dark'];
export function loadAppearance() {
  try {
    const saved = window.localStorage.getItem(preferenceKey);
    return validPreferences.includes(saved) ? saved : 'system';
  } catch { return 'system'; }
}
function systemIsDark() {
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
}
export function applyAppearance(preference = loadAppearance()) {
  const resolved = preference === 'system' ? (systemIsDark() ? 'dark' : 'light') : preference;
  document.documentElement.dataset.bsTheme = resolved;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', resolved === 'dark' ? '#0b1120' : '#f5f7fb');
}
export function useAppearance() {
  const [preference, setPreference] = useState(loadAppearance);
  useEffect(() => {
    applyAppearance(preference);
    try { window.localStorage.setItem(preferenceKey, preference); } catch { /* Session preference still works. */ }
    const media = window.matchMedia?.('(prefers-color-scheme: dark)');
    const onChange = () => applyAppearance(preference);
    media?.addEventListener('change', onChange);
    return () => media?.removeEventListener('change', onChange);
  }, [preference]);
  return [preference, setPreference];
}
