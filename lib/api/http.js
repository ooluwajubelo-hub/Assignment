'use strict';

const { timingSafeEqual } = require('node:crypto');

function allowedOrigins() {
  const configured = (process.env.CORS_ALLOWED_ORIGINS || '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
  const vercelHost = process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL;
  if (vercelHost) configured.push(`https://${vercelHost}`);
  if (!configured.length) configured.push('https://ooluwajubelo-hub.github.io');
  return new Set(configured);
}

function sendJson(res, status, payload) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

function prepareRequest(req, res, methods) {
  res.setHeader('Vary', 'Origin');
  res.setHeader('Access-Control-Allow-Methods', methods.join(', '));
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Vendor-Api-Key');
  res.setHeader('Access-Control-Max-Age', '86400');

  const origin = req.headers.origin;
  if (origin) {
    if (!allowedOrigins().has(origin)) {
      sendJson(res, 403, { error: 'This website origin is not allowed by the API.' });
      return false;
    }
    res.setHeader('Access-Control-Allow-Origin', origin);
  }

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return false;
  }
  if (!methods.includes(req.method)) {
    res.setHeader('Allow', methods.join(', '));
    sendJson(res, 405, { error: 'Method not allowed.' });
    return false;
  }
  return true;
}

function requireVendor(req, res) {
  const expected = process.env.VENDOR_API_KEY || '';
  const provided = req.headers['x-vendor-api-key'] || '';
  if (!expected) {
    sendJson(res, 503, { error: 'Vendor API access is not configured on the server.' });
    return false;
  }
  const actualBuffer = Buffer.from(String(provided));
  const expectedBuffer = Buffer.from(expected);
  if (
    actualBuffer.length !== expectedBuffer.length
    || !timingSafeEqual(actualBuffer, expectedBuffer)
  ) {
    sendJson(res, 401, { error: 'Valid vendor credentials are required.' });
    return false;
  }
  return true;
}

function positiveId(raw) {
  if (!/^[1-9]\d*$/.test(String(raw ?? ''))) return null;
  const id = Number(raw);
  return Number.isSafeInteger(id) ? id : null;
}

module.exports = { prepareRequest, positiveId, requireVendor, sendJson };
