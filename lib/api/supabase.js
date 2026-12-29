'use strict';

function databaseConfig() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    const error = new Error('Supabase is not configured on the server.');
    error.statusCode = 503;
    throw error;
  }
  return { url: url.replace(/\/+$/, ''), key };
}

async function supabase(table, { method = 'GET', query = '', body, prefer } = {}) {
  const { url, key } = databaseConfig();
  const headers = {
    apikey: key,
    Authorization: `Bearer ${key}`,
    Accept: 'application/json',
  };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (prefer) headers.Prefer = prefer;

  const response = await fetch(`${url}/rest/v1/${table}${query ? `?${query}` : ''}`, {
    method,
    headers,
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  if (!response.ok) {
    console.error(`[Supabase ${method} ${table}] returned HTTP ${response.status}`);
    const error = new Error('The shared database request failed.');
    error.statusCode = response.status >= 500 ? 502 : 400;
    throw error;
  }
  if (response.status === 204) return [];
  return response.json();
}

function sendFailure(res, error) {
  const status = Number.isInteger(error.statusCode) ? error.statusCode : 502;
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify({ error: error.message || 'The shared database is unavailable.' }));
}

module.exports = { sendFailure, supabase };
