'use strict';

const $ = (id) => document.getElementById(id);

const NEXT_STATUS = { Pending: 'Preparing', Preparing: 'Ready' };
const STAGE_META = {
  Pending: {
    icon: '⏳',
    headline: 'Pending',
    desc: 'Order received and awaiting the kitchen.',
    heroSub: (order) => `Queued in the kitchen — ${order.quantity}× ${order.item_name} is waiting to hit the line.`,
    eta: 'Est. 15–20 min',
  },
  Preparing: {
    icon: '🍳',
    headline: 'Preparing',
    desc: 'Freshly cooking on the kitchen line.',
    heroSub: (order) => `On the line right now — our chefs are preparing ${order.quantity}× ${order.item_name}.`,
    eta: 'Est. 6–10 min',
  },
  Ready: {
    icon: '✅',
    headline: 'Ready for pickup',
    desc: 'Packed and waiting at the counter.',
    heroSub: (order) => `Ready at the pass — ${order.quantity}× ${order.item_name} is ready for ${order.customer_name}.`,
    eta: 'Ready now',
  },
};

/* Sample preview orders built strictly from the live /api/menu items */
function buildSampleOrders() {
  const minutesAgo = (m) => new Date(Date.now() - m * 60000).toISOString();
  return [
    {
      id: 1042,
      customer_name: 'Maya Patel',
      item_id: 1,
      item_name: 'Margherita Pizza',
      quantity: 2,
      total_price: 25.0,
      status: 'Preparing',
      created_at: minutesAgo(9),
    },
    {
      id: 1041,
      customer_name: 'Daniel Okafor',
      item_id: 2,
      item_name: 'Spaghetti Carbonara',
      quantity: 1,
      total_price: 14.0,
      status: 'Ready',
      created_at: minutesAgo(21),
    },
    {
      id: 1040,
      customer_name: 'Sofia Reyes',
      item_id: 3,
      item_name: 'Caesar Salad',
      quantity: 2,
      total_price: 16.0,
      status: 'Pending',
      created_at: minutesAgo(3),
    },
    {
      id: 1039,
      customer_name: 'Liam Carter',
      item_id: 4,
      item_name: 'Chocolate Cake',
      quantity: 3,
      total_price: 19.5,
      status: 'Ready',
      created_at: minutesAgo(34),
    },
    {
      id: 1038,
      customer_name: 'Amara Mensah',
      item_id: 5,
      item_name: 'Iced Lemonade',
      quantity: 4,
      total_price: 12.0,
      status: 'Pending',
      created_at: minutesAgo(1),
    },
    {
      id: 1037,
      customer_name: 'Noah Kim',
      item_id: 1,
      item_name: 'Margherita Pizza',
      quantity: 1,
      total_price: 12.5,
      status: 'Preparing',
      created_at: minutesAgo(14),
    },
  ];
}

let orders = [];
let selectedOrderId = null;
let searchTerm = '';
let activeFilter = 'all';
let isDemoMode = false;
let userChoseLive = false;

const apiBase = location.hostname === 'vendor-kitchen-ift.vercel.app'
  ? ''
  : SITE_ORIGIN;

function getSelectedOrder() {
  if (!orders.length) return null;
  const found = orders.find((o) => Number(o.id) === Number(selectedOrderId));
  return found || orders[0];
}

function setModeUi(demo, reason = '') {
  isDemoMode = demo;
  const banner = $('modeBanner');
  const text = $('modeBannerText');
  const toggleBtn = $('toggleModeBtn');
  const tableBtn = $('tableModeBtn');
  const liveDot = $('liveDot');
  const headerDot = $('headerDot');
  const liveText = $('liveText');
  const sidebarStatus = $('sidebarStatus');
  const sideControlLabel = $('sideControlLabel');

  if (demo) {
    banner.hidden = false;
    text.innerHTML = reason
      ? `<strong>Preview mode</strong> — ${reason}`
      : '<strong>Preview mode</strong> — displaying sample orders built from the live Vendor Kitchen menu.';
    toggleBtn.textContent = 'Check live API';
    tableBtn.textContent = 'Try live API';
    liveDot.classList.add('demo');
    headerDot.classList.add('demo');
    liveDot.classList.remove('paused');
    headerDot.classList.remove('paused');
    liveText.textContent = 'Preview · interactive demo';
    sidebarStatus.textContent = 'Preview mode';
    sideControlLabel.textContent = 'Simulate stage';
    $('totalDelta').textContent = 'Preview data';
  } else {
    banner.hidden = true;
    tableBtn.textContent = 'Use sample preview';
    liveDot.classList.remove('demo');
    headerDot.classList.remove('demo');
    const active = document.visibilityState === 'visible';
    liveDot.classList.toggle('paused', !active);
    headerDot.classList.toggle('paused', !active);
    liveText.textContent = active ? 'Live · auto-refresh' : 'Paused · tab inactive';
    sidebarStatus.textContent = active ? 'System online' : 'Paused';
    sideControlLabel.textContent = 'Update stage';
    $('totalDelta').textContent = 'Live API feed';
  }
}

/* ---------- Stats, Pipeline & Donut ---------- */
function renderSummary() {
  const count = (status) => orders.filter((o) => o.status === status).length;
  const pending = count('Pending');
  const preparing = count('Preparing');
  const ready = count('Ready');
  const total = orders.length;

  $('countPending').textContent = pending;
  $('countPreparing').textContent = preparing;
  $('countReady').textContent = ready;
  $('countTotal').textContent = total;

  $('pipePending').textContent = pending;
  $('pipePreparing').textContent = preparing;
  $('pipeReady').textContent = ready;
  const maxPipe = Math.max(1, pending, preparing, ready);
  $('barPending').style.width = `${(pending / maxPipe) * 100}%`;
  $('barPreparing').style.width = `${(preparing / maxPipe) * 100}%`;
  $('barReady').style.width = `${(ready / maxPipe) * 100}%`;

  const pctReady = total ? Math.round((ready / total) * 100) : 0;
  $('completionChip').textContent = `${pctReady}% ready`;

  const p1 = total ? (pending / total) * 100 : 0;
  const p2 = total ? ((pending + preparing) / total) * 100 : 0;
  const donut = $('distributionDonut');
  donut.style.setProperty('--p1', `${p1}%`);
  donut.style.setProperty('--p2', `${p2}%`);
  if (!total) {
    donut.style.background = 'var(--surface-3)';
  } else {
    donut.style.background = '';
  }
  $('donutTotal').textContent = total;
  $('legendPending').textContent = pending;
  $('legendPreparing').textContent = preparing;
  $('legendReady').textContent = ready;
}

/* ---------- Hero Tracker Card ---------- */
function renderHero(order) {
  const card = $('heroTracker');
  card.classList.remove('state-pending', 'state-preparing', 'state-ready', 'state-idle');

  const pill = $('heroStatusPill');
  pill.classList.remove('pending', 'preparing', 'ready');

  if (!order) {
    card.classList.add('state-idle');
    $('heroOrderEyebrow').textContent = 'No active orders';
    $('heroStatusLabel').textContent = 'Waiting for orders';
    $('heroStatusTitle').textContent = 'Queue is clear';
    $('heroStatusSub').textContent = 'New orders placed in Vendor Kitchen will appear here automatically.';
    $('heroCustomer').textContent = '—';
    $('heroItem').textContent = '—';
    $('heroQty').textContent = '—';
    $('heroTotal').textContent = '—';
    $('heroPlaced').textContent = '—';
    $('heroAdvanceBtn').disabled = true;
    $('heroAdvanceBtn').textContent = 'No order selected';
    $('copyLinkBtn').disabled = true;
    $('heroDetailsBtn').disabled = true;
    return;
  }

  const stateClass = String(order.status).toLowerCase();
  const meta = STAGE_META[order.status] || STAGE_META.Pending;
  card.classList.add(`state-${stateClass}`);
  pill.classList.add(stateClass);

  $('heroOrderEyebrow').textContent = `${isDemoMode ? 'Preview order' : 'Live order'} · #${order.id}`;
  $('heroStatusLabel').textContent = `${meta.icon} ${meta.eta}`;
  $('heroStatusTitle').textContent = meta.headline;
  $('heroStatusSub').textContent = meta.heroSub(order);
  $('heroCustomer').textContent = order.customer_name;
  $('heroItem').textContent = order.item_name;
  $('heroQty').textContent = String(order.quantity);
  $('heroTotal').textContent = formatMoney(order.total_price);
  const rel = formatRelative(order.created_at);
  $('heroPlaced').textContent = rel ? `${formatTime(order.created_at)} (${rel})` : formatTime(order.created_at);

  const next = NEXT_STATUS[order.status];
  const advBtn = $('heroAdvanceBtn');
  advBtn.disabled = !next;
  advBtn.textContent = next ? `Move to ${next} →` : '✓ Completed';
  $('copyLinkBtn').disabled = false;
  $('heroDetailsBtn').disabled = false;
}

/* ---------- Horizontal Stepper ---------- */
function renderStepper(order) {
  const container = $('orderStepper');
  container.replaceChildren();

  if (!order) {
    $('stepperChip').textContent = 'No order';
    $('stepperHint').textContent = 'Orders will appear across Pending, Preparing, and Ready stages.';
    STAGES.forEach((stage) => {
      const meta = STAGE_META[stage];
      const step = document.createElement('div');
      step.className = 'stepper-stage future';
      step.innerHTML = `
        <div class="stepper-node">${meta.icon}</div>
        <div class="stepper-copy">
          <div class="stepper-title">${stage}</div>
          <div class="stepper-desc">${meta.desc}</div>
          <span class="stepper-meta">Waiting</span>
        </div>
      `;
      container.appendChild(step);
    });
    return;
  }

  $('stepperChip').textContent = `Order #${order.id} · ${order.customer_name}`;
  $('stepperHint').textContent = `${order.quantity}× ${order.item_name} — updated ${formatRelative(order.created_at) || 'just now'}.`;

  const index = STAGES.indexOf(order.status);
  STAGES.forEach((stage, i) => {
    const meta = STAGE_META[stage];
    const state = i < index ? 'done' : i === index ? 'current' : 'future';
    const stageClass = state === 'current' ? `current ${stage.toLowerCase()}` : state;

    const step = document.createElement('div');
    step.className = `stepper-stage ${stageClass}`;

    const node = document.createElement('div');
    node.className = 'stepper-node';
    node.textContent = i < index ? '✓' : meta.icon;

    const copy = document.createElement('div');
    copy.className = 'stepper-copy';

    const title = document.createElement('div');
    title.className = 'stepper-title';
    title.textContent = stage;

    const desc = document.createElement('div');
    desc.className = 'stepper-desc';
    desc.textContent = meta.desc;

    const badge = document.createElement('span');
    badge.className = 'stepper-meta';
    badge.textContent = i < index ? 'Completed' : i === index ? (stage === 'Ready' ? 'Ready now' : 'In progress') : 'Upcoming';

    copy.append(title, desc, badge);
    step.append(node, copy);
    container.appendChild(step);
  });
}

/* ---------- Reusable Status Controls & Timeline ---------- */
function buildStatusOptions(order) {
  const control = document.createElement('div');
  control.className = 'status-control';
  STAGES.forEach((stage) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `status-option ${order.status === stage ? 'active' : ''}`;
    button.textContent = stage;
    button.title = `Set order #${order.id} to ${stage}`;
    button.disabled = order.status === stage;
    button.addEventListener('click', (event) => {
      event.stopPropagation();
      setStatus(order, stage, button);
    });
    control.appendChild(button);
  });
  return control;
}

function fillTimeline(container, order) {
  container.replaceChildren();
  const index = order ? STAGES.indexOf(order.status) : -1;
  STAGES.forEach((stage, i) => {
    const state = !order ? 'future' : i < index ? 'done' : i === index ? 'current' : 'future';
    const step = document.createElement('div');
    step.className = `timeline-step ${state}`;
    const dot = document.createElement('div');
    dot.className = 'dot';
    dot.textContent = i < index ? '✓' : String(i + 1);
    const body = document.createElement('div');
    const label = document.createElement('div');
    label.className = 'step-label';
    label.textContent = stage;
    const time = document.createElement('div');
    time.className = 'step-time';
    time.textContent = !order
      ? 'Upcoming'
      : i < index
        ? 'Completed'
        : i === index
          ? (stage === 'Ready' ? 'Ready for pickup' : 'In progress')
          : 'Upcoming';
    body.append(label, time);
    step.append(dot, body);
    container.appendChild(step);
  });
}

function renderSideCard(order) {
  if (!order) {
    $('sideCardTitle').textContent = 'Ticket timeline';
    $('sideCardSubtitle').textContent = 'No order selected yet.';
    $('sideCardBadge').replaceChildren();
    $('sideOrderId').textContent = '—';
    $('sideCustomer').textContent = '—';
    $('sideItem').textContent = '—';
    $('sideTotal').textContent = '—';
    fillTimeline($('sideTimeline'), null);
    $('sideStatusControl').replaceChildren();
    return;
  }

  $('sideCardTitle').textContent = `Order #${order.id} timeline`;
  $('sideCardSubtitle').textContent = `Placed ${formatTime(order.created_at)}`;
  $('sideCardBadge').replaceChildren(statusBadge(order.status));
  $('sideOrderId').textContent = `#${order.id}`;
  $('sideCustomer').textContent = order.customer_name;
  $('sideItem').textContent = `${order.quantity}× ${order.item_name}`;
  $('sideTotal').textContent = formatMoney(order.total_price);
  fillTimeline($('sideTimeline'), order);
  $('sideStatusControl').replaceChildren(buildStatusOptions(order));
}

/* ---------- Modal ---------- */
function fillDetailModal(order) {
  $('detailTitle').textContent = `Order #${order.id}`;
  $('detailSubtitle').textContent = `Placed ${formatTime(order.created_at)}`;
  $('detailCustomer').textContent = order.customer_name;
  $('detailItem').textContent = order.item_name;
  $('detailQty').textContent = String(order.quantity);
  $('detailTotal').textContent = formatMoney(order.total_price);
  $('detailPlaced').textContent = formatTime(order.created_at);
  $('detailStatus').replaceChildren(statusBadge(order.status));
  fillTimeline($('detailTimeline'), order);
  $('detailStatusControl').replaceChildren(buildStatusOptions(order));

  const advanceButton = $('detailAdvance');
  advanceButton.dataset.id = order.id;
  const next = NEXT_STATUS[order.status];
  advanceButton.disabled = !next;
  advanceButton.textContent = next ? `Move to ${next} →` : '✓ Order complete';
}

function openDetail(order) {
  if (!order) return;
  fillDetailModal(order);
  openModal('detailModal');
}

/* ---------- Orders Table ---------- */
function rowFor(order, selected) {
  const tr = document.createElement('tr');
  tr.className = `clickable${selected && Number(selected.id) === Number(order.id) ? ' selected-row' : ''}`;
  tr.title = 'Click to track this order';
  tr.addEventListener('click', () => selectOrder(order.id, true));

  tr.appendChild(cell(`#${order.id}`, 'num muted'));
  tr.appendChild(cell(order.customer_name));
  tr.appendChild(cell(order.item_name));
  tr.appendChild(cell(order.quantity, 'num'));
  tr.appendChild(cell(formatMoney(order.total_price), 'num price'));
  tr.appendChild(statusCell(order));
  tr.appendChild(cell(formatTime(order.created_at), 'muted nowrap'));

  const actionTd = document.createElement('td');
  actionTd.style.textAlign = 'right';
  const actions = document.createElement('div');
  actions.className = 'row-actions';

  const trackBtn = document.createElement('button');
  trackBtn.type = 'button';
  const isSelected = selected && Number(selected.id) === Number(order.id);
  trackBtn.className = `btn btn-small ${isSelected ? 'btn-primary' : 'btn-secondary'}`;
  trackBtn.textContent = isSelected ? 'Tracking' : 'Track';
  trackBtn.addEventListener('click', (event) => {
    event.stopPropagation();
    selectOrder(order.id, true);
  });

  const infoBtn = document.createElement('button');
  infoBtn.type = 'button';
  infoBtn.className = 'icon-btn';
  infoBtn.title = `View order #${order.id} details`;
  infoBtn.setAttribute('aria-label', `View order #${order.id} details`);
  infoBtn.textContent = '↗';
  infoBtn.addEventListener('click', (event) => {
    event.stopPropagation();
    selectOrder(order.id, false);
    openDetail(order);
  });

  actions.append(trackBtn, infoBtn);
  actionTd.appendChild(actions);
  tr.appendChild(actionTd);
  return tr;
}

function renderOrdersTable() {
  const tbody = $('ordersBody');
  const selected = getSelectedOrder();
  const visible = orders.filter((order) => {
    const haystack = `${order.id} ${order.customer_name} ${order.item_name}`.toLowerCase();
    const matchesText = haystack.includes(searchTerm);
    const matchesFilter = activeFilter === 'all' || order.status === activeFilter;
    return matchesText && matchesFilter;
  });

  tbody.replaceChildren();
  if (visible.length === 0) {
    const message = orders.length === 0
      ? 'No live orders yet. Place an order or click "Use sample preview" to test the tracker.'
      : 'No orders match your search or filter.';
    tbody.appendChild(emptyRow(8, '🔔', message));
    return;
  }
  for (const order of visible) tbody.appendChild(rowFor(order, selected));
}

function renderAll() {
  const selected = getSelectedOrder();
  if (selected) selectedOrderId = selected.id;
  renderSummary();
  renderHero(selected);
  renderStepper(selected);
  renderSideCard(selected);
  renderOrdersTable();
  if (!$('detailModal').hidden && selected) {
    fillDetailModal(selected);
  }
}

function selectOrder(id, scrollToTop = false) {
  selectedOrderId = Number(id);
  const url = new URL(location.href);
  url.searchParams.set('order', String(id));
  history.replaceState({}, '', url);
  renderAll();
  if (scrollToTop) {
    $('heroTracker').scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
}

/* ---------- Status Update ---------- */
async function setStatus(order, status, button) {
  if (!order || order.status === status) return;
  if (button) button.disabled = true;

  if (isDemoMode) {
    orders = orders.map((o) => (Number(o.id) === Number(order.id) ? { ...o, status } : o));
    showToast(`Order #${order.id} → ${status} (preview)`);
    renderAll();
    return;
  }

  try {
    await api(`${apiBase}/api/orders/${order.id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    showToast(`Order #${order.id} → ${status}`);
    await loadOrders(true);
  } catch (err) {
    if (button) button.disabled = false;
    showToast(err.message, 'error');
  }
}

async function advance(order, button) {
  const next = NEXT_STATUS[order?.status];
  if (next) await setStatus(order, next, button);
}

/* ---------- Data Loading ---------- */
function applyInitialQuerySelection() {
  const param = new URLSearchParams(location.search).get('order');
  if (!param) return;
  const numeric = Number(String(param).replace(/^#/, ''));
  if (!Number.isNaN(numeric) && orders.some((o) => Number(o.id) === numeric)) {
    selectedOrderId = numeric;
  }
}

async function loadOrders(forceLive = false) {
  if (forceLive) userChoseLive = true;

  if (isDemoMode && !forceLive) {
    renderAll();
    return;
  }

  try {
    const live = await api(`${apiBase}/api/orders`);
    showError('');

    if (Array.isArray(live) && live.length > 0) {
      orders = live;
      setModeUi(false);
    } else if (userChoseLive) {
      orders = [];
      setModeUi(false);
      showToast('Connected to live API · 0 active orders');
    } else {
      orders = buildSampleOrders();
      setModeUi(true, 'live API returned 0 active orders, so sample orders from the real menu are shown.');
    }
    applyInitialQuerySelection();
    renderAll();
  } catch (err) {
    if (userChoseLive) {
      showError(`Could not reach live API (${err.message}). Switched to preview mode.`);
    }
    orders = buildSampleOrders();
    setModeUi(true, 'could not reach the live API from this browser context, showing sample orders instead.');
    applyInitialQuerySelection();
    renderAll();
  }
}

/* ---------- Events ---------- */
$('lookupForm').addEventListener('submit', (event) => {
  event.preventDefault();
  const query = $('lookupInput').value.trim().toLowerCase().replace(/^#/, '');
  if (!query) return;

  const exactId = orders.find((o) => String(o.id) === query);
  const partial = exactId || orders.find((o) =>
    `${o.id} ${o.customer_name} ${o.item_name}`.toLowerCase().includes(query)
  );
  if (!partial) {
    showToast(`No order found matching "${$('lookupInput').value.trim()}"`, 'error');
    return;
  }
  selectOrder(partial.id, true);
  showToast(`Tracking order #${partial.id}`);
});

$('orderSearch').addEventListener('input', (event) => {
  searchTerm = event.target.value.trim().toLowerCase();
  renderOrdersTable();
});

$('orderFilters').addEventListener('click', (event) => {
  const button = event.target.closest('[data-filter]');
  if (!button) return;
  activeFilter = button.dataset.filter;
  $('orderFilters').querySelectorAll('.filter-btn').forEach((b) => b.classList.toggle('active', b === button));
  renderOrdersTable();
});

$('heroAdvanceBtn').addEventListener('click', (event) => {
  const order = getSelectedOrder();
  if (order) advance(order, event.currentTarget);
});

$('detailAdvance').addEventListener('click', (event) => {
  const id = Number(event.currentTarget.dataset.id);
  const order = orders.find((o) => Number(o.id) === id);
  if (order) advance(order, event.currentTarget);
});

$('heroDetailsBtn').addEventListener('click', () => {
  openDetail(getSelectedOrder());
});

$('copyLinkBtn').addEventListener('click', async () => {
  const order = getSelectedOrder();
  if (!order) return;
  const url = new URL(location.href);
  url.searchParams.set('order', String(order.id));
  try {
    await navigator.clipboard.writeText(url.toString());
    showToast(`Copied tracking link for #${order.id}`);
  } catch {
    showToast(`Link ready: ?order=${order.id}`);
  }
});

$('themeToggleBtn').addEventListener('click', () => {
  const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  applyTheme(next);
});

$('refreshBtn').addEventListener('click', () => {
  if (isDemoMode) {
    loadOrders(true);
  } else {
    loadOrders(true).then(() => showToast('Order status refreshed'));
  }
});

$('toggleModeBtn').addEventListener('click', () => loadOrders(true));

$('tableModeBtn').addEventListener('click', () => {
  if (isDemoMode) {
    loadOrders(true);
  } else {
    orders = buildSampleOrders();
    userChoseLive = false;
    setModeUi(true, 'showing sample orders from the live Vendor Kitchen menu.');
    applyInitialQuerySelection();
    renderAll();
    showToast('Loaded sample preview orders');
  }
});

setInterval(() => {
  if (document.visibilityState === 'visible' && !isDemoMode) {
    loadOrders(false);
  }
}, 15000);

document.addEventListener('visibilitychange', () => {
  if (isDemoMode) return;
  const active = document.visibilityState === 'visible';
  $('liveDot').classList.toggle('paused', !active);
  $('headerDot').classList.toggle('paused', !active);
  $('sidebarStatus').textContent = active ? 'System online' : 'Paused';
  $('liveText').textContent = active ? 'Live · auto-refresh' : 'Paused · tab inactive';
});

loadOrders(false);
