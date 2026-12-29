'use strict';

(function configureKitchenApi() {
  const override = window.IFT_API_BASE_URL
    || document.querySelector('meta[name="ift-api-base"]')?.content;
  const sameOriginProxy = /\.vercel\.app$/i.test(window.location.hostname)
    ? window.location.origin
    : '';
  const baseUrl = override || sameOriginProxy || 'https://vendor-kitchen-ift.vercel.app';

  window.IFT_API_BASE_URL = baseUrl.replace(/\/+$/, '');
})();
