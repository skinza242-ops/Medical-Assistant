'use strict';

(function (global) {
  let accessToken = null;

  function apiBase() {
    const configured = localStorage.getItem('pro2_cloud_api') || '';
    const origin = global.location && /^https?:$/.test(global.location.protocol)
      ? global.location.origin
      : '';
    const base = (configured.trim() || origin).replace(/\/+$/, '');
    if (!base) throw new Error('Set the Azure Functions URL before signing in.');
    return base + '/api';
  }

  async function request(path, options) {
    const settings = options || {};
    const headers = Object.assign({}, settings.headers || {});
    if (accessToken) headers.Authorization = 'Bearer ' + accessToken;
    if (settings.body && !headers['Content-Type']) headers['Content-Type'] = 'application/json';
    const response = await fetch(apiBase() + path, Object.assign({}, settings, { headers: headers }));
    let payload = {};
    try { payload = await response.json(); } catch (_error) {}
    if (!response.ok) {
      const error = payload && payload.error;
      throw new Error(error && error.message ? error.message : 'The care API request failed.');
    }
    return payload;
  }

  async function establishSession(path, credentials) {
    const result = await request(path, {
      method: 'POST',
      body: JSON.stringify(credentials)
    });
    accessToken = result.accessToken;
    return result;
  }

  global.MyParentsApi = Object.freeze({
    login: (credentials) => establishSession('/auth/login', credentials),
    createAccount: (input) => establishSession('/auth/register', input),
    getCurrentUser: () => accessToken
      ? request('/auth/me', { method: 'GET' })
      : Promise.resolve({ user: { id: 'local-caregiver', name: 'Local caregiver', email: '', local: true } }),
    logout: () => { accessToken = null; },
    request: request,
    hasSession: () => Boolean(accessToken)
  });
}(window));
