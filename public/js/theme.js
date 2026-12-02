/**
 * Studio Light Mode / Command Dark Mode manager persisted in localStorage
 */

const THEME_KEY = 'jobjob_theme';
const listeners = new Set();

export function isDarkMode() {
  return document.documentElement.classList.contains('dark');
}

export function applyTheme(theme) {
  const dark = theme === 'dark';
  document.documentElement.classList.toggle('dark', dark);
  try {
    localStorage.setItem(THEME_KEY, dark ? 'dark' : 'light');
  } catch {
    // ignore storage errors
  }
  listeners.forEach((fn) => fn(dark));
}

export function toggleTheme() {
  applyTheme(isDarkMode() ? 'light' : 'dark');
}

export function onThemeChange(callback) {
  listeners.add(callback);
  return () => listeners.delete(callback);
}
