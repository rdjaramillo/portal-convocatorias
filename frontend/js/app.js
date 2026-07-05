/**
 * app.js — Enrutamiento SPA, estado global, navbar y orquestación de vistas.
 */
(function () {
  const viewEl = document.getElementById('view');
  const navbar = document.getElementById('navbar');
  const navToggle = document.getElementById('navToggle');
  const navLinks = document.getElementById('navLinks');
  const logoutBtn = document.getElementById('logoutBtn');
  const toastEl = document.getElementById('toast');

  // ── Toast ──────────────────────────────────────────────────────────
  window.showToast = function (msg, type = 'success') {
    toastEl.textContent = msg;
    toastEl.className = `toast toast-${type}`;
    toastEl.style.display = 'block';
    clearTimeout(toastEl._timeout);
    toastEl._timeout = setTimeout(() => { toastEl.style.display = 'none'; }, 3500);
  };

  // ── Auth helpers ───────────────────────────────────────────────────
  window.isLoggedIn = () => !!localStorage.getItem('token');
  window.logout = () => {
    localStorage.removeItem('token');
    navbar.style.display = 'none';
    window.location.hash = 'login';
  };

  // ── Navbar ─────────────────────────────────────────────────────────
  logoutBtn.addEventListener('click', window.logout);
  navToggle.addEventListener('click', () => navLinks.classList.toggle('nav-open'));

  // Close mobile nav on link click
  navLinks.querySelectorAll('a').forEach(a => {
    a.addEventListener('click', () => navLinks.classList.remove('nav-open'));
  });

  function showNavbar() {
    navbar.style.display = 'flex';
  }
  function hideNavbar() {
    navbar.style.display = 'none';
  }

  // Highlight active nav link
  function highlightNav(hash) {
    navLinks.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));
    const link = navLinks.querySelector(`[href="#${hash}"]`);
    if (link && link.tagName === 'A') link.classList.add('active');
  }

  // ── Router ─────────────────────────────────────────────────────────
  async function render(hash) {
    viewEl.innerHTML = '';

    if (!hash || hash === 'login') {
      hideNavbar();
      LoginView.render(viewEl);
      return;
    }

    // All other views require auth
    if (!window.isLoggedIn()) {
      window.location.hash = 'login';
      return;
    }
    showNavbar();

    // Route: #search, #search?params
    if (hash === 'search' || hash.startsWith('search?')) {
      highlightNav('search');
      const params = parseHashParams(hash);
      await SearchView.render(viewEl, params);
      return;
    }

    // Route: #detail/{id}
    const detailMatch = hash.match(/^detail\/(.+)/);
    if (detailMatch) {
      highlightNav('');
      await DetailView.render(viewEl, detailMatch[1]);
      return;
    }

    // Route: #bookmarks
    if (hash === 'bookmarks') {
      highlightNav('bookmarks');
      await BookmarksView.render(viewEl);
      return;
    }

    // Route: #saved-searches
    if (hash === 'saved-searches') {
      highlightNav('saved-searches');
      await SavedSearchesView.render(viewEl);
      return;
    }

    // Fallback
    window.location.hash = 'search';
  }

  function parseHashParams(hash) {
    const q = hash.includes('?') ? hash.split('?')[1] : '';
    const params = {};
    if (q) {
      q.split('&').forEach(p => {
        const [k, v] = p.split('=');
        if (k) params[decodeURIComponent(k)] = decodeURIComponent(v || '');
      });
    }
    return params;
  }

  function getHash() {
    const h = window.location.hash.replace(/^#/, '');
    return h || 'login';
  }

  // ── Init ───────────────────────────────────────────────────────────
  window.addEventListener('hashchange', () => render(getHash()));
  window.addEventListener('load', () => render(getHash()));
})();
