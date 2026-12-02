/**
 * Authentication Screen & Logged-in User Profile Menu Renderer
 */
import { escapeHtml, refreshIcons } from './format.js';
import { state } from './state.js';

const AUTH_ERROR_MESSAGES = {
  access_denied: 'คุณยกเลิกการเข้าสู่ระบบด้วย Google',
  invalid_state: 'คำขอเข้าสู่ระบบหมดอายุหรือไม่ถูกต้อง กรุณาลองใหม่อีกครั้ง',
  unverified_email: 'บัญชี Google นี้ยังไม่ได้ยืนยันอีเมล',
  google_not_configured: 'ยังไม่ได้ตั้งค่า GOOGLE_CLIENT_ID และ GOOGLE_CLIENT_SECRET ในไฟล์ .env',
  missing_id_token: 'ไม่ได้รับข้อมูลยืนยันตัวตนจาก Google กรุณาลองใหม่',
  oauth_failed: 'การเชื่อมต่อกับ Google ล้มเหลว กรุณาตรวจสอบการตั้งค่า Client ID / Secret และ Redirect URI'
};

let gisScriptLoaded = false;

export function showBootLoader(visible) {
  document.getElementById('boot-loader')?.classList.toggle('hidden', !visible);
}

export function showAuthScreen({ errorMessage = '' } = {}) {
  showBootLoader(false);
  document.getElementById('app-shell')?.classList.add('hidden');
  const authScreen = document.getElementById('auth-screen');
  authScreen?.classList.remove('hidden');
  authScreen?.classList.add('flex');

  const cfg = state.authConfig || {};
  const oauthBtn = document.getElementById('google-oauth-btn');
  const gisWrap = document.getElementById('google-gis-wrap');
  const setupNotice = document.getElementById('google-setup-notice');
  const callbackCode = document.getElementById('google-callback-hint');
  const devSection = document.getElementById('dev-login-section');

  if (callbackCode && cfg.callbackUrl) {
    callbackCode.textContent = cfg.callbackUrl;
  }

  // Case 1: Full Google OAuth 2.0 Redirect Flow configured (GOOGLE_CLIENT_ID + GOOGLE_CLIENT_SECRET)
  if (cfg.googleOAuthEnabled) {
    oauthBtn?.classList.remove('hidden');
    oauthBtn?.classList.add('flex');
    gisWrap?.classList.add('hidden');
    setupNotice?.classList.add('hidden');
  } else if (cfg.googleGisEnabled && cfg.googleClientId) {
    // Case 2: Only GOOGLE_CLIENT_ID configured -> Google Identity Services One-Click button
    oauthBtn?.classList.add('hidden');
    oauthBtn?.classList.remove('flex');
    gisWrap?.classList.remove('hidden');
    setupNotice?.classList.add('hidden');
    mountGoogleGisButton(cfg.googleClientId);
  } else {
    // Case 3: Credentials not yet added to .env -> show concise setup guide
    oauthBtn?.classList.add('hidden');
    oauthBtn?.classList.remove('flex');
    gisWrap?.classList.add('hidden');
    setupNotice?.classList.remove('hidden');
  }

  // Dev email-switch panel is shown ONLY when server permits it (before Google Client ID is set)
  devSection?.classList.toggle('hidden', !cfg.devLoginEnabled);

  // Check URL query ?authError=
  const params = new URLSearchParams(window.location.search);
  const urlErrCode = params.get('authError');
  const finalError =
    errorMessage || (urlErrCode ? AUTH_ERROR_MESSAGES[urlErrCode] || 'เข้าสู่ระบบไม่สำเร็จ' : '');

  setAuthError(finalError);

  if (urlErrCode) {
    params.delete('authError');
    const cleanUrl = params.toString() ? `${window.location.pathname}?${params}` : window.location.pathname;
    window.history.replaceState({}, '', cleanUrl);
  }

  refreshIcons();
}

export function setAuthError(message) {
  const banner = document.getElementById('auth-error-banner');
  const textEl = document.getElementById('auth-error-text');
  if (!banner || !textEl) return;
  if (!message) {
    banner.classList.add('hidden');
    return;
  }
  textEl.textContent = message;
  banner.classList.remove('hidden');
}

export function showAppShell() {
  showBootLoader(false);
  const authScreen = document.getElementById('auth-screen');
  authScreen?.classList.add('hidden');
  authScreen?.classList.remove('flex');
  document.getElementById('app-shell')?.classList.remove('hidden');
  renderUserProfileMenu();
  refreshIcons();
}

function getInitials(name, email) {
  const src = (name || email || 'U').trim();
  const parts = src.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return src.slice(0, 2).toUpperCase();
}

export function renderUserProfileMenu() {
  const user = state.user;
  if (!user) return;

  const avatarWrap = document.getElementById('nav-user-avatar');
  const navEmailEl = document.getElementById('nav-user-email');
  const menuNameEl = document.getElementById('user-menu-name');
  const menuEmailEl = document.getElementById('user-menu-email');
  const menuProviderEl = document.getElementById('user-menu-provider');

  if (avatarWrap) {
    if (user.picture) {
      avatarWrap.innerHTML = `
        <img
          src="${escapeHtml(user.picture)}"
          alt="${escapeHtml(user.name || user.email)}"
          referrerpolicy="no-referrer"
          class="h-7 w-7 rounded-full object-cover"
        />
      `;
    } else {
      avatarWrap.innerHTML = `
        <span class="flex h-7 w-7 items-center justify-center rounded-full bg-indigo-100 text-[11px] font-extrabold text-[#4F46E5] dark:bg-emerald-500/20 dark:text-[#10B981]">
          ${escapeHtml(getInitials(user.name, user.email))}
        </span>
      `;
    }
  }

  if (navEmailEl) navEmailEl.textContent = user.email;
  if (menuNameEl) menuNameEl.textContent = user.name || user.email.split('@')[0];
  if (menuEmailEl) menuEmailEl.textContent = user.email;
  if (menuProviderEl) {
    menuProviderEl.textContent =
      user.provider === 'google' ? 'บัญชี Google (ยืนยันแล้ว)' : 'โหมดทดสอบแยกอีเมล';
  }
}

export function closeUserMenu() {
  document.getElementById('user-menu-dropdown')?.classList.add('hidden');
}

export function toggleUserMenu() {
  document.getElementById('user-menu-dropdown')?.classList.toggle('hidden');
}

let gisCallbackHandler = null;

export function setGisCredentialHandler(handler) {
  gisCallbackHandler = handler;
}

function mountGoogleGisButton(clientId) {
  const container = document.getElementById('google-gis-btn-container');
  if (!container) return;

  const initGis = () => {
    if (!window.google?.accounts?.id) return;
    window.google.accounts.id.initialize({
      client_id: clientId,
      callback: (response) => {
        if (response?.credential && typeof gisCallbackHandler === 'function') {
          gisCallbackHandler(response.credential);
        }
      }
    });
    container.innerHTML = '';
    window.google.accounts.id.renderButton(container, {
      theme: document.documentElement.classList.contains('dark') ? 'filled_black' : 'outline',
      size: 'large',
      width: 340,
      text: 'signin_with',
      locale: 'th'
    });
  };

  if (window.google?.accounts?.id) {
    initGis();
    return;
  }

  if (!gisScriptLoaded) {
    gisScriptLoaded = true;
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = initGis;
    document.head.appendChild(script);
  }
}
