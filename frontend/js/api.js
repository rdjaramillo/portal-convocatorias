/**
 * api.js — Cliente HTTP genérico para el Portal de Convocatorias.
 * Maneja headers, token JWT, errores 401 y parsing JSON.
 */
const API = (() => {
  const BASE = 'http://localhost:8000';

  async function _request(method, path, body, params) {
    let url = `${BASE}${path}`;
    if (params) {
      const qs = new URLSearchParams();
      for (const [k, v] of Object.entries(params)) {
        if (v !== undefined && v !== null && v !== '') qs.append(k, v);
      }
      const qsStr = qs.toString();
      if (qsStr) url += `?${qsStr}`;
    }

    const headers = { 'Content-Type': 'application/json' };
    const token = localStorage.getItem('token');
    if (token) headers['Authorization'] = `Bearer ${token}`;

    const opts = { method, headers };
    if (body && method !== 'GET') opts.body = JSON.stringify(body);

    let resp;
    try {
      resp = await fetch(url, opts);
    } catch (e) {
      throw new Error('Error de conexión. Verifica que el servidor esté corriendo.');
    }

    if (resp.status === 401) {
      localStorage.removeItem('token');
      if (window.location.hash !== '#login') {
        window.location.hash = 'login';
      }
      const data = await resp.json().catch(() => ({}));
      throw new Error(data.detail || 'Sesión expirada. Inicia sesión de nuevo.');
    }

    const contentType = resp.headers.get('content-type') || '';
    let data = null;
    if (contentType.includes('application/json')) {
      data = await resp.json();
    }

    if (!resp.ok) {
      const detail = data?.detail || `Error ${resp.status}`;
      throw new Error(typeof detail === 'string' ? detail : JSON.stringify(detail));
    }

    return { status: resp.status, data };
  }

  return {
    get(path, params)  { return _request('GET', path, null, params); },
    post(path, body)   { return _request('POST', path, body); },
    delete(path)       { return _request('DELETE', path); },
  };
})();
