'use strict';

const $ = (id) => document.getElementById(id);
const money = (value) => `₦${Number(value || 0).toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

function showMenuError(message) {
  $('menuError').textContent = message;
  $('menuError').hidden = !message;
}

function showMenuNotice(message) {
  $('menuNotice').textContent = message;
  $('menuNotice').hidden = !message;
}

async function loadVendorMenu() {
  $('menuApiState').textContent = 'Connecting to API';
  try {
    const meals = await vendorApi('/api/menu?include_unavailable=true');
    if (!Array.isArray(meals)) throw new Error('The menu endpoint returned an unexpected response.');
    renderVendorMenu(meals);
    $('menuApiState').textContent = 'Shared API connected';
    showMenuError('');
  } catch (error) {
    $('menuApiState').textContent = 'API unavailable';
    showMenuError(`Could not load the shared menu: ${error.message}`);
  }
}

function renderVendorMenu(meals) {
  const body = $('menuItemsTable');
  body.replaceChildren();
  $('mealCount').textContent = `${meals.length} meal${meals.length === 1 ? '' : 's'}`;
  $('emptyMenu').hidden = meals.length > 0;

  meals.forEach((meal) => {
    const row = document.createElement('tr');
    const name = document.createElement('td');
    const strong = document.createElement('strong');
    strong.textContent = meal.name;
    const description = document.createElement('div');
    description.className = 'hint';
    description.textContent = meal.description || '';
    name.append(strong, description);
    const category = document.createElement('td');
    category.textContent = meal.category || 'Main';
    const price = document.createElement('td');
    price.textContent = money(meal.price);
    const availability = document.createElement('td');
    const badge = document.createElement('span');
    badge.className = `status-badge ${meal.is_available ? 'ready' : 'pending'}`;
    badge.textContent = meal.is_available ? 'Available' : 'Unavailable';
    availability.appendChild(badge);
    const action = document.createElement('td');
    const toggle = document.createElement('button');
    toggle.className = 'btn btn-secondary btn-small';
    toggle.type = 'button';
    toggle.textContent = meal.is_available ? 'Mark unavailable' : 'Make available';
    toggle.addEventListener('click', () => toggleAvailability(meal, toggle));
    action.appendChild(toggle);
    row.append(name, category, price, availability, action);
    body.appendChild(row);
  });
}

async function toggleAvailability(meal, button) {
  button.disabled = true;
  try {
    await vendorApi(`/api/menu/${encodeURIComponent(meal.id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ is_available: !meal.is_available }),
    });
    showMenuNotice(`${meal.name} is now ${meal.is_available ? 'unavailable' : 'available'} to customers.`);
    await loadVendorMenu();
  } catch (error) {
    showMenuError(`Could not update meal availability: ${error.message}`);
    button.disabled = false;
  }
}

async function addMeal(event) {
  event.preventDefault();
  const name = $('mealName').value.trim();
  const price = Number($('mealPrice').value);
  const description = $('mealDescription').value.trim();
  const category = $('mealCategory').value;
  if (!name || !Number.isFinite(price) || price <= 0) {
    showMenuError('Enter a meal name and a price greater than zero.');
    return;
  }

  const button = $('addMealButton');
  button.disabled = true;
  showMenuError('');
  try {
    const meal = await vendorApi('/api/menu', {
      method: 'POST',
      body: JSON.stringify({ name, price, description, category, is_available: true }),
    });
    $('addMealForm').reset();
    showMenuNotice(`${meal.name} added. It is now available on the customer menu.`);
    await loadVendorMenu();
  } catch (error) {
    showMenuError(`Could not add meal: ${error.message}`);
  } finally {
    button.disabled = false;
  }
}

$('addMealForm').addEventListener('submit', addMeal);
$('refreshMenu').addEventListener('click', loadVendorMenu);
loadVendorMenu();
