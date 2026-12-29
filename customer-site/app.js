'use strict';

const API_BASE_URL = 'https://vendor-kitchen-ift.vercel.app';
const fallbackMenu = [
  { id: 101, name: 'Signature Jollof', price: 1800, category: 'Main', description: 'Smoky party-style rice with peppers and chef sauce.', is_available: true, icon: '🍚' },
  { id: 102, name: 'Herb Chicken Rice', price: 3200, category: 'Main', description: 'Charred chicken, fragrant rice and garden greens.', is_available: true, icon: '🍗' },
  { id: 103, name: 'Creamy Beef Pasta', price: 2800, category: 'Main', description: 'Slow-cooked beef, herbs and silky tomato sauce.', is_available: true, icon: '🍝' },
  { id: 104, name: 'Sweet Plantain', price: 900, category: 'Side', description: 'Golden caramelized plantain with a soft centre.', is_available: true, icon: '🍌' },
  { id: 105, name: 'Kitchen Slaw', price: 700, category: 'Side', description: 'Fresh crunch, herbs and creamy house dressing.', is_available: true, icon: '🥗' },
  { id: 106, name: 'Citrus Cooler', price: 1200, category: 'Drink', description: 'Chilled fresh fruit with a bright citrus finish.', is_available: true, icon: '🥤' }
];

const state = {
  meals: [],
  selected: null,
  quantity: 1,
  category: 'All',
  search: '',
  usingPreview: false
};

const $ = (id) => document.getElementById(id);
const money = (value) => `₦${Number(value || 0).toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  localStorage.setItem('vk.customer.theme', theme);
  $('themeButton').textContent = theme === 'dark' ? '☀' : '☾';
}

function initTheme() {
  applyTheme(localStorage.getItem('vk.customer.theme') === 'dark' ? 'dark' : 'light');
  $('themeButton').addEventListener('click', () => {
    applyTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
  });
}

async function fetchMenu() {
  try {
    const response = await fetch(`${API_BASE_URL}/api/menu`, { headers: { Accept: 'application/json' } });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    if (!Array.isArray(data)) throw new Error('Invalid menu response');
    state.meals = data.filter((meal) => meal.is_available !== false);
  } catch (error) {
    state.usingPreview = true;
    state.meals = fallbackMenu;
  }
  renderMenu();
  if (state.usingPreview) showStatus('Preview menu shown — live API unavailable');
}

function inferCategory(meal) {
  if (meal.category) return meal.category;
  const name = `${meal.name || ''} ${meal.description || ''}`.toLowerCase();
  if (/juice|drink|water|tea|coffee|soda/.test(name)) return 'Drink';
  if (/salad|plantain|coleslaw|fries|side/.test(name)) return 'Side';
  return 'Main';
}

function visibleMeals() {
  return state.meals.filter((meal) => {
    const categoryMatches = state.category === 'All' || inferCategory(meal) === state.category;
    const haystack = `${meal.name || ''} ${meal.description || ''}`.toLowerCase();
    return categoryMatches && haystack.includes(state.search.toLowerCase());
  });
}

function renderMenu() {
  const grid = $('menuGrid');
  const meals = visibleMeals();
  grid.replaceChildren();

  if (!meals.length) {
    const empty = document.createElement('p');
    empty.className = 'order-status';
    empty.textContent = 'No meals match your search.';
    grid.append(empty);
    return;
  }

  meals.forEach((meal) => {
    const card = document.createElement('article');
    card.className = `meal-card${state.selected?.id === meal.id ? ' selected' : ''}`;
    card.tabIndex = 0;
    card.setAttribute('role', 'button');
    card.setAttribute('aria-pressed', state.selected?.id === meal.id ? 'true' : 'false');
    card.innerHTML = `
      <div class="meal-card-head">
        <span class="meal-icon">${mealVisual(meal)}</span>
        <div>
          <h3>${escapeHtml(meal.name)}</h3>
          <p>${escapeHtml(meal.description || 'Freshly prepared by the kitchen.')}</p>
        </div>
      </div>
      <div class="meal-card-foot">
        <strong class="meal-price">${money(meal.price)}</strong>
        <span class="select-label">${state.selected?.id === meal.id ? '✓ Selected' : 'Select meal'}</span>
      </div>
    `;
    const select = () => selectMeal(meal);
    card.addEventListener('click', select);
    card.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        select();
      }
    });
    grid.append(card);
  });
}

function escapeHtml(value) {
  const node = document.createElement('span');
  node.textContent = String(value ?? '');
  return node.innerHTML;
}

function mealVisual(meal) {
  if (meal.icon) return meal.icon;
  if (meal.image) {
    return `<img src="${escapeHtml(meal.image)}" alt="${escapeHtml(meal.name)}" loading="lazy">`;
  }
  const text = `${meal.name || ''} ${meal.description || ''}`.toLowerCase();
  if (/chicken|meat|beef|fish/.test(text)) return '🍗';
  if (/pasta|noodle|spaghetti/.test(text)) return '🍝';
  if (/rice|jollof|pilaf/.test(text)) return '🍚';
  if (/juice|drink|water|tea|coffee/.test(text)) return '🥤';
  if (/plantain|side|salad|vegetable/.test(text)) return '🥗';
  return '🍽️';
}

function selectMeal(meal) {
  state.selected = meal;
  state.quantity = 1;
  $('quantity').textContent = '1';
  $('placeOrderButton').disabled = false;
  $('selectedMeal').className = 'selected-meal';
  $('selectedMeal').innerHTML = `
    <span class="meal-icon">${mealVisual(meal)}</span>
    <div><strong>${escapeHtml(meal.name)}</strong><span>${money(meal.price)} each</span></div>
  `;
  updateTotal();
  renderMenu();
}

function updateQuantity(change) {
  state.quantity = Math.max(1, Math.min(99, state.quantity + change));
  $('quantity').textContent = String(state.quantity);
  updateTotal();
}

function updateTotal() {
  const total = state.selected ? Number(state.selected.price || 0) * state.quantity : 0;
  $('orderTotal').textContent = money(total);
  $('orderCount').textContent = `${state.selected ? state.quantity : 0} item${state.quantity === 1 || !state.selected ? '' : 's'}`;
}

function showStatus(message) {
  $('orderStatus').textContent = message;
}

function showToast(message) {
  const toast = $('toast');
  toast.textContent = message;
  toast.classList.add('visible');
  setTimeout(() => toast.classList.remove('visible'), 3500);
}

async function submitOrder(event) {
  event.preventDefault();
  const name = $('customerName').value.trim();
  $('nameError').textContent = '';
  if (!name) {
    $('nameError').textContent = 'Please enter your name.';
    $('customerName').focus();
    return;
  }
  if (!state.selected) return;
  if (state.usingPreview) {
    showToast('This preview menu is unavailable for live checkout.');
    showStatus('Connect the live kitchen API before placing an order.');
    return;
  }

  const button = $('placeOrderButton');
  button.disabled = true;
  button.innerHTML = 'Placing order…';
  showStatus('Sending order to the kitchen…');

  try {
    const response = await fetch(`${API_BASE_URL}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        customer_name: name,
        item_id: Number(state.selected.id),
        quantity: state.quantity
      })
    });
    const data = await response.json().catch(() => null);
    if (!response.ok) throw new Error(data?.error || data?.message || `HTTP ${response.status}`);

    const orderId = data.id || data.order_id || data.orderId;
    showStatus(`Order confirmed${orderId ? ` · #${orderId}` : ''}`);
    showToast(`Order placed${orderId ? ` — ${orderId}` : ''}`);
    if (orderId) {
      sessionStorage.setItem('vk.lastOrderId', String(orderId));
      setTimeout(() => {
        window.location.href = `track.html?id=${encodeURIComponent(orderId)}`;
      }, 900);
    }
  } catch (error) {
    showStatus(`Could not place order: ${error.message}`);
  } finally {
    button.disabled = false;
    button.innerHTML = 'Place order <span>→</span>';
  }
}

function initMenu() {
  $('decreaseQuantity').addEventListener('click', () => updateQuantity(-1));
  $('increaseQuantity').addEventListener('click', () => updateQuantity(1));
  $('orderForm').addEventListener('submit', submitOrder);
  $('menuSearch').addEventListener('input', (event) => {
    state.search = event.target.value;
    renderMenu();
  });
  document.querySelectorAll('.category').forEach((button) => {
    button.addEventListener('click', () => {
      state.category = button.dataset.category;
      document.querySelectorAll('.category').forEach((item) => item.classList.toggle('active', item === button));
      renderMenu();
    });
  });
  fetchMenu();
  updateTotal();
}

initTheme();
initMenu();
