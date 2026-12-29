'use strict';

let promptedForVendorKey = false;

async function vendorApi(path, options = {}) {
  let key = sessionStorage.getItem('vk.vendor.apiKey') || '';
  if (!key && !promptedForVendorKey) {
    promptedForVendorKey = true;
    key = window.prompt('Enter the vendor API key configured by the site administrator:') || '';
    if (key) sessionStorage.setItem('vk.vendor.apiKey', key);
  }
  if (!key) {
    throw new Error('Vendor access key is required. Reload this page after obtaining the key.');
  }

  try {
    return await api(path, {
      ...options,
      headers: { ...(options.headers || {}), 'X-Vendor-Api-Key': key },
    });
  } catch (error) {
    if (error.status === 401) {
      sessionStorage.removeItem('vk.vendor.apiKey');
      throw new Error('Vendor API key is invalid. Reload this page and try again.');
    }
    throw error;
  }
}
