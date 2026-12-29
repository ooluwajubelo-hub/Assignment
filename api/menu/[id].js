'use strict';

const { positiveId, prepareRequest, requireVendor, sendJson } = require('../../lib/api/http');
const { sendFailure, supabase } = require('../../lib/api/supabase');

module.exports = async function updateMenuAvailabilityHandler(req, res) {
  if (!prepareRequest(req, res, ['PATCH', 'OPTIONS'])) return;
  if (!requireVendor(req, res)) return;

  const id = positiveId(req.query?.id);
  if (!id) return sendJson(res, 400, { error: 'Meal ID must be a positive whole number.' });
  if (typeof req.body?.is_available !== 'boolean') {
    return sendJson(res, 400, { error: 'is_available must be true or false.' });
  }

  try {
    const rows = await supabase('menu_items', {
      method: 'PATCH',
      query: `id=eq.${id}&select=id,name,description,category,price,is_available,created_at`,
      body: { is_available: req.body.is_available },
      prefer: 'return=representation',
    });
    if (!rows.length) return sendJson(res, 404, { error: `Meal #${id} was not found.` });
    return sendJson(res, 200, rows[0]);
  } catch (error) {
    return sendFailure(res, error);
  }
};
