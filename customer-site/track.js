'use strict';

const $ = (id) => document.getElementById(id);
const stages = ['Pending', 'Preparing', 'Ready'];
const money = (value) => `₦${Number(value || 0).toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
let currentOrderId = null;
let isFetching = false;

function initTheme() {
  const saved = localStorage.getItem('vk.customer.theme') === 'dark' ? 'dark' : 'light';
  document.documentElement.dataset.theme = saved;
  $('themeButton').textContent = saved === 'dark' ? '☀' : '☾';
  $('themeButton').addEventListener('click', () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    localStorage.setItem('vk.customer.theme', next);
    $('themeButton').textContent = next === 'dark' ? '☀' : '☾';
  });
}

function renderProgress(status) {
  const index = stages.indexOf(status);
  document.querySelectorAll('.progress-step').forEach((step, stepIndex) => {
    step.classList.toggle('done', stepIndex < index);
    step.classList.toggle('current', stepIndex === index);
  });
  $('progressLine').style.width = index <= 0 ? '0%' : index === 1 ? '50%' : '100%';
  $('trackedStatus').textContent = status || 'Unknown';
}

async function trackOrder(event) {
  if (event) event.preventDefault();
  const id = $('orderId').value.trim();
  $('trackingError').textContent = '';
  if (!id) {
    $('trackingError').textContent = 'Enter your Order ID.';
    return;
  }

  if (isFetching) return;
  isFetching = true;
  try {
    const data = await api(`/api/orders/${encodeURIComponent(id)}`);

    $('trackedOrderId').textContent = `#${data.id || data.order_id || id}`;
    $('trackedCustomer').textContent = data.customer_name || '—';
    $('trackedMeal').textContent = data.item_name || data.meal_name || data.name || '—';
    $('trackedQuantity').textContent = data.quantity ?? '—';
    $('trackedTotal').textContent = data.total_price != null ? money(data.total_price) : '—';
    renderProgress(stages.includes(data.status) ? data.status : 'Pending');
    $('trackingResult').hidden = false;
    $('trackingError').textContent = '';
    currentOrderId = String(data.id || data.order_id || id);
  } catch (error) {
    if (!$('trackingResult').hidden) {
      $('trackingError').textContent = `Could not refresh order: ${error.message}`;
    } else {
      $('trackingError').textContent = `Could not find order: ${error.message}`;
    }
  } finally {
    isFetching = false;
  }
}

initTheme();
$('trackingForm').addEventListener('submit', trackOrder);

const params = new URLSearchParams(window.location.search);
const orderId = params.get('id') || sessionStorage.getItem('vk.lastOrderId');
if (orderId) {
  $('orderId').value = orderId;
  trackOrder();
}

setInterval(() => {
  if (currentOrderId && document.visibilityState === 'visible') trackOrder();
}, 5000);
