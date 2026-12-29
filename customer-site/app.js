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
  sort: 'recommended',
  cart: JSON.parse(localStorage.getItem('vk.customer.cart') || '[]'),
  favorites: new Set(JSON.parse(localStorage.getItem('vk.customer.favorites') || '[]')),
  promoApplied: false,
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
  const meals = state.meals.filter((meal) => {
    const categoryMatches = state.category === 'All'
      || (state.category === 'Favorites' && state.favorites.has(Number(meal.id)))
      || inferCategory(meal) === state.category;
    const haystack = `${meal.name || ''} ${meal.description || ''}`.toLowerCase();
    return categoryMatches && haystack.includes(state.search.toLowerCase());
  });
  if (state.sort === 'price-low') meals.sort((a, b) => Number(a.price || 0) - Number(b.price || 0));
  if (state.sort === 'price-high') meals.sort((a, b) => Number(b.price || 0) - Number(a.price || 0));
  if (state.sort === 'name') meals.sort((a, b) => String(a.name).localeCompare(String(b.name)));
  return meals;
}

function renderMenu() {
  const grid = $('menuGrid');
  const meals = visibleMeals();
  grid.replaceChildren();
  $('menuResultCount').textContent = `${meals.length} dish${meals.length === 1 ? '' : 'es'}`;

  if (!meals.length) {
    const empty = document.createElement('p');
    empty.className = 'order-status';
    empty.textContent = 'No meals match your search.';
    grid.append(empty);
    return;
  }

  meals.forEach((meal) => {
    const mealId = Number(meal.id);
    const favorite = state.favorites.has(mealId);
    const card = document.createElement('article');
    card.className = `meal-card${Number(state.selected?.id) === mealId ? ' selected' : ''}`;
    card.tabIndex = 0;
    card.setAttribute('role', 'button');
    card.setAttribute('aria-pressed', Number(state.selected?.id) === mealId ? 'true' : 'false');
    card.innerHTML = `
      <button class="favorite-meal${favorite ? ' active' : ''}" type="button" aria-label="${favorite ? 'Remove from' : 'Add to'} favorites">${favorite ? '♥' : '♡'}</button>
      <div class="meal-card-head">
        <span class="meal-icon">${mealVisual(meal)}</span>
        <div class="meal-card-copy">
          <h3>${escapeHtml(meal.name)}</h3>
          <p>${escapeHtml(meal.description || 'Freshly prepared by the kitchen.')}</p>
        </div>
      </div>
      <div class="meal-card-foot">
        <strong class="meal-price">${money(meal.price)}</strong>
        <button class="quick-add" type="button" aria-label="Add ${escapeHtml(meal.name)} to bag">＋</button>
      </div>
    `;
    const select = () => selectMeal(meal);
    card.querySelector('.favorite-meal').addEventListener('click', (event) => {
      event.stopPropagation();
      toggleFavorite(meal);
    });
    card.querySelector('.quick-add').addEventListener('click', (event) => {
      event.stopPropagation();
      addToCart(meal, 1);
    });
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
  const subtotal = state.selected ? Number(state.selected.price || 0) * state.quantity : 0;
  const total = state.promoApplied ? subtotal * .9 : subtotal;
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

function toggleFavorite(meal) {
  const mealId = Number(meal.id);
  if (state.favorites.has(mealId)) state.favorites.delete(mealId);
  else state.favorites.add(mealId);
  localStorage.setItem('vk.customer.favorites', JSON.stringify([...state.favorites]));
  $('favoriteCount').textContent = String(state.favorites.size);
  renderMenu();
  showToast(state.favorites.has(mealId) ? 'Saved to favorites' : 'Removed from favorites');
}

function saveCart() {
  localStorage.setItem('vk.customer.cart', JSON.stringify(state.cart));
}

function cartSubtotal() {
  const subtotal = state.cart.reduce((sum, item) => sum + Number(item.price || 0) * Number(item.quantity || 1), 0);
  return state.promoApplied ? subtotal * .9 : subtotal;
}

function addToCart(meal, quantity) {
  const existing = state.cart.find((item) => Number(item.id) === Number(meal.id));
  if (existing) existing.quantity = Math.min(99, Number(existing.quantity || 1) + quantity);
  else state.cart.push({ id: meal.id, name: meal.name, price: Number(meal.price || 0), quantity, icon: meal.icon || mealVisual(meal) });
  saveCart();
  updateCart();
  showToast(`${meal.name} added to your bag`);
  openCart();
}

function updateCart() {
  const count = state.cart.reduce((sum, item) => sum + Number(item.quantity || 1), 0);
  $('cartCount').textContent = String(count);
  $('cartSubtotal').textContent = money(cartSubtotal());
  $('checkoutBag').disabled = count === 0;

  const container = $('cartItems');
  container.replaceChildren();
  if (!state.cart.length) {
    container.innerHTML = '<div class="drawer-empty"><span>🛍️</span><p>Your bag is empty</p></div>';
    return;
  }

  state.cart.forEach((item) => {
    const line = document.createElement('div');
    line.className = 'cart-line';
    line.innerHTML = `
      <div class="cart-line-icon">${escapeHtml(item.icon)}</div>
      <div><strong>${escapeHtml(item.name)}</strong><small>${money(item.price)} each</small></div>
      <div class="cart-line-actions">
        <button type="button" data-cart-action="minus" aria-label="Decrease ${escapeHtml(item.name)}">−</button>
        <span>${item.quantity}</span>
        <button type="button" data-cart-action="plus" aria-label="Increase ${escapeHtml(item.name)}">＋</button>
      </div>
    `;
    line.querySelector('[data-cart-action="minus"]').addEventListener('click', () => changeCartQuantity(item.id, -1));
    line.querySelector('[data-cart-action="plus"]').addEventListener('click', () => changeCartQuantity(item.id, 1));
    container.append(line);
  });
}

function changeCartQuantity(mealId, change) {
  const item = state.cart.find((entry) => Number(entry.id) === Number(mealId));
  if (!item) return;
  item.quantity = Number(item.quantity || 1) + change;
  if (item.quantity <= 0) state.cart = state.cart.filter((entry) => Number(entry.id) !== Number(mealId));
  saveCart();
  updateCart();
}

function openCart() {
  $('cartDrawer').classList.add('open');
  $('cartDrawer').setAttribute('aria-hidden', 'false');
  $('drawerBackdrop').hidden = false;
  document.body.classList.add('modal-open');
}

function closeCart() {
  $('cartDrawer').classList.remove('open');
  $('cartDrawer').setAttribute('aria-hidden', 'true');
  $('drawerBackdrop').hidden = true;
  document.body.classList.remove('modal-open');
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
  addToCart(state.selected, state.quantity);
  $('selectedMeal').className = 'selected-empty';
  $('selectedMeal').innerHTML = '<span class="empty-icon">🍽️</span><p>Select another meal</p>';
  state.selected = null;
  state.quantity = 1;
  $('quantity').textContent = '1';
  $('placeOrderButton').disabled = true;
  updateTotal();
  renderMenu();
}

async function checkoutBag() {
  const name = $('customerName').value.trim();
  $('nameError').textContent = '';
  if (!name) {
    closeCart();
    $('nameError').textContent = 'Please enter your name before checkout.';
    $('customerName').focus();
    showToast('Enter your name to continue');
    return;
  }
  if (!state.cart.length) return;
  if (state.usingPreview) {
    $('cartMessage').textContent = 'Live checkout is unavailable because the kitchen API is offline.';
    showToast('Live kitchen API unavailable');
    return;
  }

  const button = $('checkoutBag');
  button.disabled = true;
  button.textContent = 'Sending bag…';
  let lastOrderId = null;

  try {
    for (const item of state.cart) {
      const response = await fetch(`${API_BASE_URL}/api/orders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          customer_name: name,
          item_id: Number(item.id),
          quantity: Number(item.quantity)
        })
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(data?.error || data?.message || `HTTP ${response.status}`);
      lastOrderId = data.id || data.order_id || data.orderId || lastOrderId;
    }

    state.cart = [];
    saveCart();
    updateCart();
    closeCart();
    showToast(lastOrderId ? `Bag checked out — Order #${lastOrderId}` : 'Bag checked out');
    if (lastOrderId) {
      sessionStorage.setItem('vk.lastOrderId', String(lastOrderId));
      setTimeout(() => window.location.href = `track.html?id=${encodeURIComponent(lastOrderId)}`, 900);
    }
  } catch (error) {
    $('cartMessage').textContent = `Could not checkout: ${error.message}`;
  } finally {
    button.disabled = state.cart.length === 0;
    button.innerHTML = 'Checkout bag <span>→</span>';
  }
}

function initMenu() {
  $('decreaseQuantity').addEventListener('click', () => updateQuantity(-1));
  $('increaseQuantity').addEventListener('click', () => updateQuantity(1));
  $('orderForm').addEventListener('submit', submitOrder);
  $('cartButton').addEventListener('click', openCart);
  $('mobileCart').addEventListener('click', openCart);
  $('closeCart').addEventListener('click', closeCart);
  $('drawerBackdrop').addEventListener('click', closeCart);
  $('checkoutBag').addEventListener('click', checkoutBag);
  $('favoritesButton').addEventListener('click', () => {
    state.category = 'Favorites';
    document.querySelectorAll('.category').forEach((item) => item.classList.toggle('active', item.dataset.category === 'Favorites'));
    document.getElementById('menu').scrollIntoView({ behavior: 'smooth' });
    renderMenu();
  });
  $('mobileFavorites').addEventListener('click', () => {
    state.category = 'Favorites';
    document.querySelectorAll('.category').forEach((item) => item.classList.toggle('active', item.dataset.category === 'Favorites'));
    document.getElementById('menu').scrollIntoView({ behavior: 'smooth' });
    renderMenu();
  });
  $('menuSearch').addEventListener('input', (event) => {
    state.search = event.target.value;
    renderMenu();
  });
  $('sortMeals').addEventListener('change', (event) => {
    state.sort = event.target.value;
    renderMenu();
  });
  $('applyPromo').addEventListener('click', () => {
    const code = $('promoCode').value.trim().toUpperCase();
    if (code === 'IFT10') {
      state.promoApplied = true;
      $('promoMessage').textContent = 'IFT10 applied — 10% off';
      updateTotal();
      updateCart();
    } else {
      state.promoApplied = false;
      $('promoMessage').textContent = code ? 'Promo code not recognised' : 'Enter a promo code';
      updateTotal();
      updateCart();
    }
  });
  document.querySelectorAll('.category').forEach((button) => {
    button.addEventListener('click', () => {
      state.category = button.dataset.category;
      document.querySelectorAll('.category').forEach((item) => item.classList.toggle('active', item === button));
      renderMenu();
    });
  });
  $('favoriteCount').textContent = String(state.favorites.size);
  updateCart();
  fetchMenu();
  updateTotal();
}

initTheme();
initMenu();
