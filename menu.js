'use strict';

/* ============================================================
   Customer Menu & Ordering Page
   Integrates (via API_BASE_URL in common.js):
     GET  /api/menu
     POST /api/orders
          Body: { customer_name, item_id, quantity }
   ============================================================ */

const $ = (id) => document.getElementById(id);

let menuItems = [];
let isSubmitting = false;

function getSelectedMeal() {
  const id = Number($('mealSelect').value);
  return menuItems.find((item) => Number(item.id) === id) || null;
}

function setMenuStatus(state, text) {
  const dot = $('menuStatusDot');
  dot.classList.remove('paused', 'demo');
  if (state === 'error') {
    dot.classList.add('paused');
    dot.style.background = 'var(--red)';
  } else if (state === 'loading') {
    dot.classList.add('demo');
    dot.style.background = '';
  } else {
    dot.style.background = '';
  }
  $('menuStatusText').textContent = text;
}

function showFieldError(inputId, errorId, message) {
  const input = $(inputId);
  const errorEl = $(errorId);
  if (message) {
    input.classList.add('input-invalid');
    errorEl.textContent = message;
    errorEl.hidden = false;
  } else {
    input.classList.remove('input-invalid');
    errorEl.textContent = '';
    errorEl.hidden = true;
  }
}

function clearFormErrors() {
  showFieldError('customerName', 'customerNameError', '');
  showFieldError('mealSelect', 'mealSelectError', '');
  showFieldError('quantityInput', 'quantityError', '');
  $('orderFormError').hidden = true;
}

function updateEstimate() {
  const meal = getSelectedMeal();
  const rawQty = Number($('quantityInput').value);
  const qty = Number.isInteger(rawQty) && rawQty > 0 ? rawQty : 0;

  if (!meal) {
    $('estimateTotal').textContent = '—';
    $('estimateBreakdown').textContent = 'Select a meal to see price';
    return;
  }

  const unitPrice = Number(meal.price || 0);
  if (!qty) {
    $('estimateTotal').textContent = formatMoney(0);
    $('estimateBreakdown').textContent = `${meal.name} · ${formatMoney(unitPrice)} each`;
    return;
  }

  $('estimateTotal').textContent = formatMoney(unitPrice * qty);
  $('estimateBreakdown').textContent = `${qty} × ${meal.name} (${formatMoney(unitPrice)} each)`;
}

function syncSelectedCard() {
  const selectedId = Number($('mealSelect').value);
  document.querySelectorAll('.meal-card').forEach((card) => {
    const active = Number(card.dataset.id) === selectedId;
    card.classList.toggle('selected', active);
    const pill = card.querySelector('.meal-select-pill');
    if (pill) pill.textContent = active ? '✓ Selected' : 'Select';
    card.setAttribute('aria-pressed', active ? 'true' : 'false');
  });
}

function selectMeal(id) {
  $('mealSelect').value = String(id);
  showFieldError('mealSelect', 'mealSelectError', '');
  syncSelectedCard();
  updateEstimate();
  if (window.innerWidth <= 920) {
    $('orderForm').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

function renderMenuSkeletons() {
  const grid = $('menuGrid');
  grid.replaceChildren();
  for (let i = 0; i < 4; i++) {
    const card = document.createElement('div');
    card.className = 'skeleton-card';
    card.innerHTML = `
      <div class="skeleton" style="width:70%;height:16px"></div>
      <div class="skeleton" style="width:45%"></div>
      <div class="skeleton" style="width:100%;height:26px"></div>
    `;
    grid.appendChild(card);
  }
}

function renderMenuError(err) {
  const area = $('menuErrorArea');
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
  if (err.kind === 'http') {
    title.textContent = `Backend HTTP error (${err.status}) loading menu`;
  } else if (err.kind === 'timeout') {
    title.textContent = 'Menu request timed out';
  } else if (err.kind === 'invalid_json') {
    title.textContent = 'Invalid JSON response from menu API';
  } else {
    title.textContent = 'Network or CORS error loading menu';
  }

  const message = document.createElement('p');
  message.textContent = err.message;

  const endpoint = document.createElement('p');
  const label = document.createTextNode('Endpoint: ');
  const code = document.createElement('code');
  code.textContent = `GET ${API_BASE_URL}/api/menu`;
  endpoint.append(label, code);

  const retryBtn = document.createElement('button');
  retryBtn.type = 'button';
  retryBtn.className = 'btn btn-secondary btn-small';
  retryBtn.textContent = '↻ Retry loading menu';
  retryBtn.addEventListener('click', loadMenu);

  body.append(title, message, endpoint, retryBtn);
  alert.append(icon, body);
  area.appendChild(alert);

  const grid = $('menuGrid');
  grid.replaceChildren();
  const empty = document.createElement('div');
  empty.className = 'empty';
  empty.style.gridColumn = '1 / -1';
  const emptyIcon = document.createElement('div');
  emptyIcon.className = 'icon';
  emptyIcon.textContent = '🔌';
  const emptyText = document.createElement('p');
  emptyText.textContent = 'Menu unavailable until the backend API responds. No placeholder meals are shown.';
  empty.append(emptyIcon, emptyText);
  grid.appendChild(empty);
}

function renderMenu(items) {
  const grid = $('menuGrid');
  const select = $('mealSelect');
  grid.replaceChildren();
  select.replaceChildren();

  const available = items.filter((item) => item.is_available !== false);

  if (available.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'empty';
    empty.style.gridColumn = '1 / -1';
    empty.innerHTML = '<div class="icon">🍽️</div><p>No meals are currently available. Please check back soon.</p>';
    grid.appendChild(empty);

    const opt = document.createElement('option');
    opt.value = '';
    opt.textContent = 'No available meals';
    select.appendChild(opt);
    select.disabled = true;
    $('submitOrderBtn').disabled = true;
    $('menuSubtitle').textContent = '0 meals available right now.';
    updateEstimate();
    return;
  }

  const placeholder = document.createElement('option');
  placeholder.value = '';
  placeholder.textContent = '— Choose a meal —';
  select.appendChild(placeholder);

  available.forEach((item) => {
    const opt = document.createElement('option');
    opt.value = String(item.id);
    opt.textContent = `${item.name} — ${formatMoney(item.price)}`;
    select.appendChild(opt);

    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'meal-card';
    card.dataset.id = String(item.id);
    card.setAttribute('aria-pressed', 'false');

    const top = document.createElement('div');
    top.className = 'meal-card-top';

    const avatar = document.createElement('div');
    avatar.className = 'meal-avatar';
    avatar.textContent = String(item.name || '?').trim().charAt(0).toUpperCase();

    const info = document.createElement('div');
    info.className = 'meal-card-info';

    const title = document.createElement('div');
    title.className = 'meal-card-title';
    title.textContent = item.name;

    const meta = document.createElement('div');
    meta.className = 'meal-card-meta';
    meta.textContent = 'Available now';

    info.append(title, meta);
    top.append(avatar, info);

    const bottom = document.createElement('div');
    bottom.className = 'meal-card-bottom';

    const price = document.createElement('span');
    price.className = 'meal-price';
    price.textContent = formatMoney(item.price);

    const pill = document.createElement('span');
    pill.className = 'meal-select-pill';
    pill.textContent = 'Select';

    bottom.append(price, pill);
    card.append(top, bottom);
    card.addEventListener('click', () => selectMeal(item.id));
    grid.appendChild(card);
  });

  select.disabled = false;
  $('submitOrderBtn').disabled = false;
  $('menuSubtitle').textContent = `${available.length} available meal${available.length === 1 ? '' : 's'} · click a meal to select it.`;
  syncSelectedCard();
  updateEstimate();
}

async function loadMenu() {
  $('menuErrorArea').hidden = true;
  $('reloadMenuBtn').disabled = true;
  $('mealSelect').disabled = true;
  $('submitOrderBtn').disabled = true;
  $('menuSubtitle').textContent = 'Fetching available meals from the kitchen…';
  setMenuStatus('loading', 'Connecting to API…');
  renderMenuSkeletons();

  try {
    const data = await api('/api/menu');
    if (!Array.isArray(data)) {
      throw new ApiError('Unexpected response format from /api/menu (expected a JSON array).');
    }
    menuItems = data;
    renderMenu(menuItems);
    const liveCount = menuItems.filter((item) => item.is_available !== false).length;
    setMenuStatus('ok', `${liveCount} meal${liveCount === 1 ? '' : 's'} available`);
  } catch (err) {
    menuItems = [];
    const opt = document.createElement('option');
    opt.value = '';
    opt.textContent = 'Menu unavailable';
    $('mealSelect').replaceChildren(opt);
    $('mealSelect').disabled = true;
    $('submitOrderBtn').disabled = true;
    $('menuSubtitle').textContent = 'Unable to load menu right now.';
    setMenuStatus('error', 'API unavailable');
    renderMenuError(err);
    updateEstimate();
  } finally {
    $('reloadMenuBtn').disabled = false;
  }
}

function validateOrderForm() {
  clearFormErrors();
  let valid = true;

  const customerName = $('customerName').value.trim();
  const itemIdRaw = $('mealSelect').value;
  const qtyRaw = $('quantityInput').value.trim();
  const quantity = Number(qtyRaw);

  if (!customerName) {
    showFieldError('customerName', 'customerNameError', 'Please enter your name.');
    valid = false;
  }

  if (!itemIdRaw || !getSelectedMeal()) {
    showFieldError('mealSelect', 'mealSelectError', 'Please select a meal from the menu.');
    valid = false;
  }

  if (!qtyRaw || !Number.isInteger(quantity) || quantity < 1 || quantity > 99) {
    showFieldError('quantityInput', 'quantityError', 'Quantity must be a whole number between 1 and 99.');
    valid = false;
  }

  return valid ? { customer_name: customerName, item_id: Number(itemIdRaw), quantity } : null;
}

function showOrderReceipt(order) {
  $('receiptOrderId').textContent = `#${order.id}`;
  $('receiptCustomer').textContent = order.customer_name || '—';
  $('receiptMeal').textContent = order.item_name || '—';
  $('receiptQty').textContent = String(order.quantity ?? '—');
  $('receiptTotal').textContent = formatMoney(order.total_price);
  $('receiptStatus').replaceChildren(statusBadge(order.status || 'Pending'));
  $('trackOrderLink').href = `order-status.html?id=${encodeURIComponent(order.id)}`;
  $('copyOrderIdBtn').dataset.id = String(order.id);
  $('orderReceipt').hidden = false;
  $('orderReceipt').scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function setSubmitting(loading) {
  isSubmitting = loading;
  const btn = $('submitOrderBtn');
  btn.disabled = loading || menuItems.length === 0;
  if (loading) {
    btn.innerHTML = '<span class="btn-spinner" aria-hidden="true"></span> Placing order…';
  } else {
    btn.textContent = 'Place Order →';
  }
}

async function handleOrderSubmit(event) {
  event.preventDefault();
  if (isSubmitting) return;

  const payload = validateOrderForm();
  if (!payload) return;

  setSubmitting(true);
  $('orderFormError').hidden = true;

  try {
    /* Exact Developer 2 -> Developer 1 JSON contract */
    const order = await api('/api/orders', {
      method: 'POST',
      body: JSON.stringify({
        customer_name: payload.customer_name,
        item_id: payload.item_id,
        quantity: payload.quantity,
      }),
    });

    if (!order || order.id == null) {
      throw new ApiError('The server did not return a valid Order ID.');
    }

    showOrderReceipt(order);
    showToast(`Order #${order.id} placed successfully!`);
    $('orderForm').reset();
    $('quantityInput').value = '1';
    syncSelectedCard();
    updateEstimate();
  } catch (err) {
    $('orderFormErrorText').textContent = err.message;
    $('orderFormError').hidden = false;
    showToast(err.message, 'error');
  } finally {
    setSubmitting(false);
  }
}

/* ---------- Events ---------- */
$('orderForm').addEventListener('submit', handleOrderSubmit);
$('reloadMenuBtn').addEventListener('click', loadMenu);

$('mealSelect').addEventListener('change', () => {
  showFieldError('mealSelect', 'mealSelectError', '');
  syncSelectedCard();
  updateEstimate();
});

$('customerName').addEventListener('input', () => {
  if ($('customerName').value.trim()) showFieldError('customerName', 'customerNameError', '');
});

$('quantityInput').addEventListener('input', () => {
  showFieldError('quantityInput', 'quantityError', '');
  updateEstimate();
});

$('qtyMinus').addEventListener('click', () => {
  const current = Math.max(1, parseInt($('quantityInput').value, 10) || 1);
  $('quantityInput').value = String(Math.max(1, current - 1));
  showFieldError('quantityInput', 'quantityError', '');
  updateEstimate();
});

$('qtyPlus').addEventListener('click', () => {
  const current = Math.max(1, parseInt($('quantityInput').value, 10) || 1);
  $('quantityInput').value = String(Math.min(99, current + 1));
  showFieldError('quantityInput', 'quantityError', '');
  updateEstimate();
});

$('copyOrderIdBtn').addEventListener('click', async () => {
  const id = $('copyOrderIdBtn').dataset.id;
  if (!id) return;
  try {
    await navigator.clipboard.writeText(id);
    showToast(`Copied Order ID #${id}`);
  } catch {
    showToast(`Your Order ID is #${id}`);
  }
});

$('placeAnotherBtn').addEventListener('click', () => {
  $('orderReceipt').hidden = true;
  $('customerName').focus();
  window.scrollTo({ top: 0, behavior: 'smooth' });
});

loadMenu();
