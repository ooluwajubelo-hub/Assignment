'use strict';

/* ============================================================
   Customer Order Status Tracker
   Integrates (via API_BASE_URL in common.js):
     GET /api/orders/:id
   Read-only customer view (no vendor controls or fake data).
   ============================================================ */

const $ = (id) => document.getElementById(id);

const STAGE_META = {
  Pending: {
    icon: '⏳',
    headline: 'Pending',
    pill: 'Pending',
    desc: 'Order received and waiting for the kitchen.',
    heroSub: (order) => `Your order for ${order.quantity}× ${order.item_name} has been received and is queued for preparation.`,
  },
  Preparing: {
    icon: '🍳',
    headline: 'Preparing',
    pill: 'Preparing',
    desc: 'Our kitchen is cooking your meal now.',
    heroSub: (order) => `Good news, ${order.customer_name}! The kitchen is actively preparing your ${order.quantity}× ${order.item_name}.`,
  },
  Ready: {
    icon: '✅',
    headline: 'Ready',
    pill: 'Ready for pickup',
    desc: 'Packed and ready for pickup.',
    heroSub: (order) => `Your order of ${order.quantity}× ${order.item_name} is ready for pickup!`,
  },
};

let currentOrderId = null;
let isFetching = false;

function setLoading(loading) {
  isFetching = loading;
  const btn = $('checkStatusBtn');
  btn.disabled = loading;
  if (loading) {
    btn.innerHTML = '<span class="btn-spinner" aria-hidden="true"></span> Checking…';
  } else {
    btn.textContent = 'Check Status';
  }
  $('refreshStatusBtn').disabled = loading;
  $('trackerLoading').hidden = !loading;
}

function showInputError(message) {
  const input = $('orderIdInput');
  const errEl = $('orderIdError');
  if (message) {
    input.classList.add('input-invalid');
    errEl.textContent = message;
    errEl.hidden = false;
  } else {
    input.classList.remove('input-invalid');
    errEl.textContent = '';
    errEl.hidden = true;
  }
}

function showTrackerError(titleText, messageText, endpointPath = '', showRetryId = null) {
  const area = $('trackerErrorArea');
  area.hidden = false;
  area.replaceChildren();

  const alert = document.createElement('div');
  alert.className = 'api-alert';
  alert.setAttribute('role', 'alert');

  const icon = document.createElement('span');
  icon.className = 'alert-icon';
  icon.textContent = '⚠️';

  const body = document.createElement('div');
  const title = document.createElement('strong');
  title.textContent = titleText;

  const message = document.createElement('p');
  message.textContent = messageText;
  body.append(title, message);

  if (endpointPath) {
    const ep = document.createElement('p');
    const code = document.createElement('code');
    code.textContent = `GET ${API_BASE_URL}${endpointPath}`;
    ep.append(document.createTextNode('Endpoint: '), code);
    body.appendChild(ep);
  }

  if (showRetryId !== null) {
    const retry = document.createElement('button');
    retry.type = 'button';
    retry.className = 'btn btn-secondary btn-small';
    retry.textContent = '↻ Try again';
    retry.addEventListener('click', () => checkOrderStatus(showRetryId));
    body.appendChild(retry);
  }

  alert.append(icon, body);
  area.appendChild(alert);
}

function renderStepper(order) {
  const container = $('orderStepper');
  container.replaceChildren();

  const statusIndex = STAGES.indexOf(order.status);
  STAGES.forEach((stage, i) => {
    const meta = STAGE_META[stage];
    const state = statusIndex === -1
      ? 'future'
      : i < statusIndex
        ? 'done'
        : i === statusIndex
          ? 'current'
          : 'future';
    const stageClass = state === 'current' ? `current ${stage.toLowerCase()}` : state;

    const step = document.createElement('div');
    step.className = `stepper-stage ${stageClass}`;

    const node = document.createElement('div');
    node.className = 'stepper-node';
    node.textContent = i < statusIndex ? '✓' : meta.icon;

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
    badge.textContent = i < statusIndex
      ? 'Completed'
      : i === statusIndex
        ? (stage === 'Ready' ? 'Ready now' : 'Current status')
        : 'Upcoming';

    copy.append(title, desc, badge);
    step.append(node, copy);
    container.appendChild(step);
  });
}

function renderOrder(order) {
  const statusKey = STAGES.includes(order.status) ? order.status : 'Pending';
  const meta = STAGE_META[statusKey];
  const stateClass = statusKey.toLowerCase();

  const hero = $('statusHero');
  hero.classList.remove('state-pending', 'state-preparing', 'state-ready', 'state-idle');
  hero.classList.add(`state-${stateClass}`);

  const pill = $('heroStatusPill');
  pill.classList.remove('pending', 'preparing', 'ready');
  pill.classList.add(stateClass);

  $('heroOrderEyebrow').textContent = `Order #${order.id}`;
  $('heroStatusBadgeText').textContent = `${meta.icon} ${meta.pill}`;
  $('heroStatusTitle').textContent = order.status || meta.headline;
  $('heroStatusSub').textContent = meta.heroSub(order);
  $('heroCustomer').textContent = order.customer_name || '—';
  $('heroMeal').textContent = order.item_name || '—';
  $('heroQty').textContent = String(order.quantity ?? '—');
  $('heroTotal').textContent = formatMoney(order.total_price);

  $('stepperHint').textContent = `Showing current status for Order #${order.id}.`;
  $('orderStatusBadge').replaceChildren(statusBadge(order.status));
  renderStepper(order);

  $('detailOrderId').textContent = `#${order.id}`;
  $('detailCustomer').textContent = order.customer_name || '—';
  $('detailMeal').textContent = order.item_name || '—';
  $('detailQty').textContent = String(order.quantity ?? '—');
  $('detailTotal').textContent = formatMoney(order.total_price);
  $('detailStatus').replaceChildren(statusBadge(order.status));

  if (order.created_at) {
    $('detailPlacedWrap').hidden = false;
    const rel = formatRelative(order.created_at);
    $('detailPlaced').textContent = rel
      ? `${formatTime(order.created_at)} (${rel})`
      : formatTime(order.created_at);
  } else {
    $('detailPlacedWrap').hidden = true;
  }

  $('orderResult').hidden = false;
}

function parseOrderId(raw) {
  const cleaned = String(raw || '').trim().replace(/^#/, '');
  if (!cleaned) return { valid: false, message: 'Please enter your Order ID.' };
  if (!/^\d+$/.test(cleaned) || Number(cleaned) < 1) {
    return { valid: false, message: 'Order ID must be a positive whole number (e.g. 12).' };
  }
  return { valid: true, id: Number(cleaned) };
}

async function checkOrderStatus(id, { silent = false, quiet = false } = {}) {
  if (isFetching) return;

  currentOrderId = id;
  showInputError('');
  $('trackerErrorArea').hidden = true;
  if (!silent) $('orderResult').hidden = true;
  setLoading(true);

  const endpoint = `/api/orders/${encodeURIComponent(id)}`;
  try {
    const order = await api(endpoint);
    if (!order || order.id == null) {
      throw new ApiError('The server returned an invalid order response.');
    }

    renderOrder(order);
    const url = new URL(location.href);
    url.searchParams.set('id', String(order.id));
    url.searchParams.delete('order');
    history.replaceState({}, '', url);

    if (silent && !quiet) showToast(`Order #${order.id} status refreshed`);
  } catch (err) {
    if (!silent) $('orderResult').hidden = true;
    if (err.status === 404) {
      showTrackerError(
        `Order #${id} not found`,
        `We couldn't find an order with ID #${id}. Please double-check your Order ID and try again.`,
        endpoint,
        null
      );
    } else if (err.kind === 'timeout') {
      showTrackerError(
        'Order status request timed out',
        err.message,
        endpoint,
        id
      );
    } else if (err.kind === 'invalid_json') {
      showTrackerError(
        'Invalid JSON response from backend',
        err.message,
        endpoint,
        id
      );
    } else if (err.kind === 'http') {
      showTrackerError(
        `Backend HTTP error (${err.status})`,
        err.message,
        endpoint,
        id
      );
    } else if (err.isNetworkError) {
      showTrackerError(
        'Network or CORS error reaching backend',
        err.message,
        endpoint,
        id
      );
    } else {
      showTrackerError(
        'Could not check order status',
        err.message,
        endpoint,
        id
      );
    }
  } finally {
    setLoading(false);
  }
}

/* ---------- Events ---------- */
$('lookupForm').addEventListener('submit', (event) => {
  event.preventDefault();
  const parsed = parseOrderId($('orderIdInput').value);
  if (!parsed.valid) {
    showInputError(parsed.message);
    $('orderIdInput').focus();
    return;
  }
  checkOrderStatus(parsed.id);
});

$('orderIdInput').addEventListener('input', () => {
  if ($('orderIdInput').value.trim()) showInputError('');
});

$('refreshStatusBtn').addEventListener('click', () => {
  if (currentOrderId != null) checkOrderStatus(currentOrderId, { silent: true });
});

setInterval(() => {
  if (currentOrderId != null && document.visibilityState === 'visible' && !isFetching) {
    checkOrderStatus(currentOrderId, { silent: true, quiet: true });
  }
}, 5000);

/* Auto-lookup if opened with ?id=12 or legacy ?order=12 */
(function initFromQuery() {
  const params = new URLSearchParams(location.search);
  const queryId = params.get('id') || params.get('order');
  if (!queryId) return;
  const parsed = parseOrderId(queryId);
  $('orderIdInput').value = queryId;
  if (parsed.valid) checkOrderStatus(parsed.id);
})();
