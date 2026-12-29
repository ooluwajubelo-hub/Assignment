'use strict';

const { positiveId, prepareRequest, sendJson } = require('../../lib/api/http');
const { sendFailure, supabase } = require('../../lib/api/supabase');

module.exports = async function orderByIdHandler(req, res) {
  if (!prepareRequest(req, res, ['GET', 'OPTIONS'])) return;
  const id = positiveId(req.query?.id);
  if (!id) return sendJson(res, 400, { error: 'Order ID must be a positive whole number.' });

  try {
    const rows = await supabase('orders', {
      query: `select=id,item_id,item_name,quantity,total_price,status,created_at&id=eq.${id}&limit=1`,
    });
    if (!rows.length) return sendJson(res, 404, { error: `Order #${id} was not found.` });
    return sendJson(res, 200, rows[0]);
  } catch (error) {
    return sendFailure(res, error);
  }
};
