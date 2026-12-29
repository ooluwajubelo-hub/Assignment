'use strict';

const { prepareRequest, requireVendor, sendJson } = require('../lib/api/http');
const { sendFailure, supabase } = require('../lib/api/supabase');

module.exports = async function ordersHandler(req, res) {
  if (!prepareRequest(req, res, ['GET', 'POST', 'OPTIONS'])) return;

  if (req.method === 'GET') {
    if (!requireVendor(req, res)) return;
    try {
      const rows = await supabase('orders', {
        query: 'select=id,customer_name,item_id,item_name,quantity,total_price,status,created_at&order=created_at.desc',
      });
      return sendJson(res, 200, rows);
    } catch (error) {
      return sendFailure(res, error);
    }
  }

  const customerName = typeof req.body?.customer_name === 'string'
    ? req.body.customer_name.trim()
    : '';
  const itemId = Number(req.body?.item_id);
  const quantity = Number(req.body?.quantity);
  if (!customerName || customerName.length > 80) {
    return sendJson(res, 400, { error: 'Customer name is required and must be 80 characters or fewer.' });
  }
  if (!Number.isSafeInteger(itemId) || itemId < 1) {
    return sendJson(res, 400, { error: 'Select a valid meal.' });
  }
  if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 99) {
    return sendJson(res, 400, { error: 'Quantity must be a whole number between 1 and 99.' });
  }

  try {
    const meals = await supabase('menu_items', {
      query: `select=id,name,price,is_available&id=eq.${itemId}&limit=1`,
    });
    const meal = meals[0];
    if (!meal || !meal.is_available) {
      return sendJson(res, 400, { error: 'That meal is unavailable. Refresh the menu and choose another.' });
    }

    const totalPrice = Number((Number(meal.price) * quantity).toFixed(2));
    const rows = await supabase('orders', {
      method: 'POST',
      query: 'select=id,customer_name,item_id,item_name,quantity,total_price,status,created_at',
      body: {
        customer_name: customerName,
        item_id: meal.id,
        item_name: meal.name,
        quantity,
        total_price: totalPrice,
        status: 'Pending',
      },
      prefer: 'return=representation',
    });
    return sendJson(res, 201, rows[0]);
  } catch (error) {
    return sendFailure(res, error);
  }
};
