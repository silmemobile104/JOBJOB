/**
 * Lightweight Thai Toast Notification System
 */
import { escapeHtml, refreshIcons } from './format.js';

const TONE_STYLES = {
  success: {
    icon: 'check-circle-2',
    wrapper: 'bg-slate-900 dark:bg-slate-800 text-white border-emerald-500/50',
    iconColor: 'text-emerald-400'
  },
  error: {
    icon: 'alert-circle',
    wrapper: 'bg-red-600 text-white border-red-400/50',
    iconColor: 'text-white'
  },
  warning: {
    icon: 'alert-triangle',
    wrapper: 'bg-amber-500 text-slate-950 border-amber-300/60',
    iconColor: 'text-slate-950'
  },
  info: {
    icon: 'info',
    wrapper: 'bg-slate-900 dark:bg-slate-800 text-white border-indigo-400/50',
    iconColor: 'text-indigo-400'
  }
};

export function showToast(message, tone = 'success', durationMs = 3000) {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const style = TONE_STYLES[tone] || TONE_STYLES.success;
  const el = document.createElement('div');
  el.className = `toast-enter pointer-events-auto flex items-center gap-2.5 px-4 py-3 rounded-xl border shadow-lg text-sm font-medium ${style.wrapper}`;
  el.innerHTML = `
    <i data-lucide="${style.icon}" class="w-4 h-4 shrink-0 ${style.iconColor}"></i>
    <span class="flex-1">${escapeHtml(message)}</span>
  `;

  container.appendChild(el);
  refreshIcons();

  setTimeout(() => {
    el.style.transition = 'opacity 180ms ease, transform 180ms ease';
    el.style.opacity = '0';
    el.style.transform = 'translateY(8px)';
    setTimeout(() => el.remove(), 200);
  }, durationMs);
}
