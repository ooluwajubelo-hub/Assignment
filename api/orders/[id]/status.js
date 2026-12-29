'use strict';

const { positiveId, prepareRequest, requireVendor, sendJson } = require('../../../lib/api/http');
const { sendFailure, supabase } = require('../../../lib/api/supabase');

const transitions = {
  Pending: 'Preparing',
  Preparing: 'Ready',
};

module.exports = async function updateOrderStatusHandler(req, res) {
  if (!prepareRequest(req, res, ['PATCH', 'OPTIONS'])) return;
  if (!requireVendor(req, res)) return;

  const id = positiveId(req.query?.id);
  const status = req.body?.status;
  if (!id) return sendJson(res, 400, { error: 'Order ID must be a positive whole number.' });
  if (!['Pending', 'Preparing', 'Ready'].includes(status)) {
    return sendJson(res, 400, { error: 'Status must be Pending, Preparing, or Ready.' });
  }

  try {
    const currentRows = await supabase('orders', {
      query: `select=id,status&id=eq.${id}&limit=1`,
    });
    if (!currentRows.length) return sendJson(res, 404, { error: `Order #${id} was not found.` });
    const currentStatus = currentRows[0].status;
    if (currentStatus !== status && transitions[currentStatus] !== status) {
      return sendJson(res, 409, { error: `Order status cannot move from ${currentStatus} to ${status}.` });
    }

    const rows = await supabase('orders', {
      method: 'PATCH',
      query: `id=eq.${id}&select=id,customer_name,item_id,item_name,quantity,total_price,status,created_at`,
      body: { status },
      prefer: 'return=representation',
    });
    if (!rows.length) return sendJson(res, 404, { error: `Order #${id} was not found.` });
    return sendJson(res, 200, rows[0]);
  } catch (error) {
    return sendFailure(res, error);
  }
};
