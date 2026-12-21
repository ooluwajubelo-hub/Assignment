'use strict';

/* ============================================================
   Shared helpers for Vendor Kitchen screens
   Matched to https://vendor-kitchen-ift.vercel.app/common.js
   ============================================================ */

const STAGES = ['Pending', 'Preparing', 'Ready'];
const SITE_ORIGIN = 'https://vendor-kitchen-ift.vercel.app';

async function api(path, options = {}) {
  const res = await fetch(path, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
  });
  let data = null;
  try { data = await res.json(); } catch { /* empty response */ }
  if (!res.ok) throw new Error((data && data.error) || `Request failed (${res.status})`);
  return data;
}

function formatMoney(value) {
  return '$' + Number(value || 0).toFixed(2);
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
  badge.className = `status-badge ${String(status).toLowerCase()}`;
  badge.textContent = status;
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
  setTimeout(() => toast.remove(), 3400);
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

  const hostLabel = location.host && !location.protocol.startsWith('file')
    ? location.host
    : 'vendor-kitchen-ift.vercel.app';
  document.querySelectorAll('[data-api-host]').forEach((el) => { el.textContent = `API · ${hostLabel}`; });
})();

/* ---------- Mobile navigation ---------- */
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

/* ---------- Sidebar clock ---------- */
(function startClock() {
  const el = document.getElementById('clock');
  if (!el) return;
  const tick = () => {
    el.textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };
  tick();
  setInterval(tick, 30000);
})();
