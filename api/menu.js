'use strict';

const { prepareRequest, requireVendor, sendJson } = require('../lib/api/http');
const { sendFailure, supabase } = require('../lib/api/supabase');

module.exports = async function menuHandler(req, res) {
  if (!prepareRequest(req, res, ['GET', 'POST', 'OPTIONS'])) return;

  if (req.method === 'GET') {
    const includeUnavailable = req.query?.include_unavailable === 'true';
    if (includeUnavailable && !requireVendor(req, res)) return;
    try {
      const rows = await supabase('menu_items', {
        query: `select=id,name,description,category,price,is_available,created_at${includeUnavailable ? '' : '&is_available=eq.true'}&order=name.asc`,
      });
      return sendJson(res, 200, rows);
    } catch (error) {
      return sendFailure(res, error);
    }
  }

  if (!requireVendor(req, res)) return;
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const description = typeof req.body?.description === 'string' ? req.body.description.trim() : '';
  const category = typeof req.body?.category === 'string' ? req.body.category.trim() : '';
  const price = Number(req.body?.price);
  if (!name || name.length > 120 || description.length > 500 || !Number.isFinite(price) || price <= 0) {
    return sendJson(res, 400, { error: 'Provide a meal name (up to 120 characters), description (up to 500 characters), and a price greater than zero.' });
  }

  try {
    const rows = await supabase('menu_items', {
      method: 'POST',
      query: 'select=id,name,description,category,price,is_available,created_at',
      body: { name, description, category: category || null, price, is_available: req.body.is_available !== false },
      prefer: 'return=representation',
    });
    return sendJson(res, 201, rows[0]);
  } catch (error) {
    return sendFailure(res, error);
  }
};
