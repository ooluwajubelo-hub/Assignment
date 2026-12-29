'use strict';

/* ============================================================
   Shared helpers for Vendor Kitchen screens
   Developer 2 Customer App — integrated with Developer 1 API
   ============================================================ */

const STAGES = ['Pending', 'Preparing', 'Ready'];
const configuredApiBase = (
  typeof window !== 'undefined' && (
    window.IFT_API_BASE_URL ||
    document.querySelector('meta[name="ift-api-base"]')?.content
  )
) || '';

// Use same-origin API routes on Vercel to avoid browser CORS entirely.
// Other static hosts (including GitHub Pages) can use an explicitly
// configured hosted API or the default Vendor Kitchen API.
const API_BASE_URL = (
  typeof window !== 'undefined' && /\.vercel\.app$/.test(window.location.hostname)
    ? window.location.origin
    : (configuredApiBase || 'https://vendor-kitchen-ift.vercel.app')
).replace(/\/+$/, '');

const SITE_ORIGIN = typeof window !== 'undefined'
  ? window.location.origin
  : API_BASE_URL;

class ApiError extends Error {
  constructor(message, { status = 0, isNetworkError = false, kind = 'unknown', url = '', cause = null } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.isNetworkError = isNetworkError;
    this.kind = kind; // 'network_or_cors' | 'timeout' | 'http' | 'invalid_json' | 'unknown'
    this.url = url;
    this.cause = cause;
  }
}

async function api(path, options = {}) {
  const url = /^https?:\/\//i.test(path) ? path : `${API_BASE_URL}${path}`;
  const method = (options.method || 'GET').toUpperCase();
  const timeoutMs = options.timeoutMs || 10000;
  const controller = typeof AbortController === 'function' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;

  let res;
  try {
    res = await fetch(url, {
      ...options,
      method,
      ...(controller ? { signal: controller.signal } : {}),
      headers: {
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...(options.headers || {}),
      },
    });
  } catch (err) {
    console.error(`[API ${method} ${url}] fetch failed:`, err);
    if (err && err.name === 'AbortError') {
      throw new ApiError(
        `Request to ${url} timed out after ${Math.round(timeoutMs / 1000)}s. Confirm the backend at ${API_BASE_URL} is reachable and responding.`,
        { status: 0, isNetworkError: true, kind: 'timeout', url, cause: err }
      );
    }
    throw new ApiError(
      `Cannot connect to ${url}. Because browsers do not expose whether a failed fetch is a network outage or a CORS block, check two things: (1) ${API_BASE_URL} is reachable, and (2) it sends Access-Control-Allow-Origin for ${location.origin || 'this page'}. See DevTools → Console/Network for details.`,
      { status: 0, isNetworkError: true, kind: 'network_or_cors', url, cause: err }
    );
  } finally {
    if (timer) clearTimeout(timer);
  }

  const rawText = await res.text();
  let data = null;
  let parseFailed = false;
  if (rawText) {
    try {
      data = JSON.parse(rawText);
    } catch (err) {
      parseFailed = true;
      console.error(`[API ${method} ${url}] invalid JSON response:`, err);
    }
  }

  if (!res.ok) {
    const serverMessage = data && (data.error || data.message);
    throw new ApiError(
      serverMessage || `Server responded with HTTP ${res.status}${res.statusText ? ` ${res.statusText}` : ''} on ${method} ${url}.`,
      { status: res.status, isNetworkError: false, kind: 'http', url }
    );
  }

  if (parseFailed) {
    throw new ApiError(
      `Server at ${url} returned HTTP ${res.status} with non-JSON content.`,
      { status: res.status, isNetworkError: false, kind: 'invalid_json', url }
    );
  }

  return data;
}

function formatMoney(value) {
  return '₦' + Number(value || 0).toLocaleString('en-NG', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function parseDate(value) {
  if (!value) return null;
  const raw = String(value).trim();
  const normalized = raw.includes('T')
    ? raw
    : `${raw.replace(' ', 'T')}Z`;
  const date = new Date(normalized);
  return Number.isNaN(date.getTime()) ? null : date;
}

function formatTime(value) {
  if (!value) return '—';
  const date = parseDate(value);
  return !date
    ? String(value)
    : date.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function formatRelative(value) {
  const date = parseDate(value);
  if (!date) return '';
  const mins = Math.max(0, Math.round((Date.now() - date.getTime()) / 60000));
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ${mins % 60}m ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

function cell(text, className) {
  const td = document.createElement('td');
  td.textContent = text == null ? '' : String(text);
  if (className) td.className = className;
  return td;
}

function emptyRow(colspan, icon, message) {
  const tr = document.createElement('tr');
  const td = document.createElement('td');
  td.colSpan = colspan;
  td.className = 'empty';
  const badge = document.createElement('span');
  badge.className = 'icon';
  badge.textContent = icon;
  td.append(badge, document.createTextNode(message));
  tr.appendChild(td);
  return tr;
}

function statusBadge(status) {
  const badge = document.createElement('span');
  badge.className = `status-badge ${String(status || '').toLowerCase()}`;
  badge.textContent = status || 'Unknown';
  return badge;
}

function progressDots(status) {
  const dots = document.createElement('div');
  dots.className = 'progress-dots';
  const index = STAGES.indexOf(status);
  STAGES.forEach((stage, i) => {
    const dot = document.createElement('i');
    dot.className = i < index ? 'done' : i === index ? 'current' : '';
    dot.title = stage;
    dots.appendChild(dot);
  });
  return dots;
}

function statusCell(order) {
  const td = document.createElement('td');
  td.append(statusBadge(order.status), progressDots(order.status));
  return td;
}

function showToast(message, type = 'success') {
  const container = document.getElementById('toasts');
  if (!container) return;
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.textContent = message;
  container.appendChild(toast);
  setTimeout(() => toast.remove(), 3800);
}

function showError(message) {
  const banner = document.getElementById('errorBanner');
  if (!banner) return;
  if (message) {
    banner.textContent = `⚠️ ${message}`;
    banner.style.display = 'block';
  } else {
    banner.style.display = 'none';
    banner.textContent = '';
  }
}

/* ---------- Modals ---------- */
function openModal(id) {
  const modal = document.getElementById(id);
  if (!modal) return;
  modal.hidden = false;
  document.body.classList.add('modal-open');
  const focusable = modal.querySelector('input, select, textarea, button');
  if (focusable) setTimeout(() => focusable.focus(), 30);
}

function closeModal(id) {
  const modal = document.getElementById(id);
  if (!modal) return;
  modal.hidden = true;
  if (!document.querySelector('.modal-backdrop:not([hidden])')) {
    document.body.classList.remove('modal-open');
  }
}

document.addEventListener('click', (event) => {
  if (event.target.classList.contains('modal-backdrop')) {
    closeModal(event.target.id);
    return;
  }
  const closer = event.target.closest('[data-close]');
  if (closer) closeModal(closer.closest('.modal-backdrop')?.id);
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    document.querySelectorAll('.modal-backdrop:not([hidden])').forEach((m) => closeModal(m.id));
  }
});

/* ---------- Preferences (theme, branding) ---------- */
function applyTheme(theme) {
  const next = theme === 'dark' ? 'dark' : 'light';
  document.documentElement.dataset.theme = next;
  localStorage.setItem('vk.theme', next);
  const btn = document.getElementById('themeToggleBtn');
  if (btn) btn.textContent = next === 'dark' ? '☀ Light' : '☾ Dark';
}

(function initPreferences() {
  const theme = localStorage.getItem('vk.theme') === 'dark' ? 'dark' : 'light';
  applyTheme(theme);

  const name = localStorage.getItem('vk.brand') || 'Vendor Kitchen';
  const tagline = localStorage.getItem('vk.tagline') || 'Control center';
  document.querySelectorAll('[data-brand-name]').forEach((el) => { el.textContent = name; });
  document.querySelectorAll('[data-brand-tagline]').forEach((el) => { el.textContent = tagline; });
  document.querySelectorAll('[data-api-host]').forEach((el) => { el.textContent = `API · ${API_BASE_URL.replace(/^https?:\/\//, '')}`; });

  const themeBtn = document.getElementById('themeToggleBtn');
  if (themeBtn && !themeBtn.dataset.bound) {
    themeBtn.dataset.bound = '1';
    themeBtn.addEventListener('click', () => {
      const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      applyTheme(next);
    });
  }
})();

/* ---------- Mobile navigation (vendor sidebar pages) ---------- */
(function initNavigation() {
  const toggle = document.getElementById('navToggle');
  const sidebar = document.getElementById('sidebar');
  const backdrop = document.getElementById('sidebarBackdrop');
  if (!toggle || !sidebar || !backdrop) return;

  const setOpen = (open) => {
    sidebar.classList.toggle('open', open);
    backdrop.classList.toggle('show', open);
  };
  toggle.addEventListener('click', () => setOpen(!sidebar.classList.contains('open')));
  backdrop.addEventListener('click', () => setOpen(false));
  sidebar.querySelectorAll('.nav a').forEach((a) => a.addEventListener('click', () => setOpen(false)));
})();

/* ---------- Sidebar clock (vendor pages) ---------- */
(function startClock() {
  const el = document.getElementById('clock');
  if (!el) return;
  const tick = () => {
    el.textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };
  tick();
  setInterval(tick, 30000);
})();
