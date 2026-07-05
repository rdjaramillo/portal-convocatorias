/**
 * search.js — Vista de búsqueda de convocatorias con filtros, resultados y paginación.
 */
const SearchView = (() => {
  let currentPage = 1;
  let currentFilters = {};
  let facetas = null;
  let bookmarkedIds = new Set();

  async function render(container, preloadFilters = {}) {
    currentFilters = { ...preloadFilters, limit: 20 };
    currentPage = parseInt(preloadFilters.page) || 1;

    container.innerHTML = `
      <div class="search-layout">
        <!-- Sidebar -->
        <aside class="search-sidebar" id="searchSidebar">
          <div class="sidebar-header">
            <h3>Filtros</h3>
            <button class="sidebar-close" id="sidebarClose">✕</button>
          </div>
          <form id="filterForm" class="filter-form">
            <!-- Search bar (also in sidebar for mobile) -->
            <div class="form-group">
              <label for="filterQ">Buscar</label>
              <input type="text" id="filterQ" placeholder="Ej: construcción colegio" maxlength="200"
                     value="${escapeHtml(currentFilters.q || '')}">
            </div>

            <div class="form-group">
              <label for="filterEntidad">Entidad</label>
              <input type="text" id="filterEntidad" placeholder="Ej: ALCALDIA MUNICIPIO DE..."
                     value="${escapeHtml(currentFilters.entidad || '')}" maxlength="200">
            </div>

            <div class="form-group">
              <label for="filterDepto">Departamento</label>
              <select id="filterDepto"><option value="">Todos</option></select>
            </div>

            <div class="form-group">
              <label for="filterModalidad">Modalidad</label>
              <select id="filterModalidad"><option value="">Todas</option></select>
            </div>

            <div class="form-group">
              <label for="filterEstado">Estado</label>
              <select id="filterEstado"><option value="">Todos</option></select>
            </div>

            <div class="form-row">
              <div class="form-group">
                <label for="filterFechaDesde">Fecha Desde</label>
                <input type="date" id="filterFechaDesde" value="${currentFilters.fecha_desde || ''}">
              </div>
              <div class="form-group">
                <label for="filterFechaHasta">Fecha Hasta</label>
                <input type="date" id="filterFechaHasta" value="${currentFilters.fecha_hasta || ''}">
              </div>
            </div>

            <div class="form-row">
              <div class="form-group">
                <label for="filterCuantiaMin">Cuantía Mín (COP)</label>
                <input type="number" id="filterCuantiaMin" placeholder="0" min="0"
                       value="${currentFilters.cuantia_min || ''}">
              </div>
              <div class="form-group">
                <label for="filterCuantiaMax">Cuantía Máx (COP)</label>
                <input type="number" id="filterCuantiaMax" placeholder="0" min="0"
                       value="${currentFilters.cuantia_max || ''}">
              </div>
            </div>

            <div class="form-group">
              <label for="filterAdjudicado">Adjudicado</label>
              <select id="filterAdjudicado">
                <option value="">Indistinto</option>
                <option value="SI" ${currentFilters.adjudicado === 'SI' ? 'selected' : ''}>Sí</option>
                <option value="NO" ${currentFilters.adjudicado === 'NO' ? 'selected' : ''}>No</option>
              </select>
            </div>

            <button type="submit" class="btn btn-primary btn-full">Aplicar Filtros</button>
            <button type="button" id="clearFilters" class="btn btn-secondary btn-full">Limpiar</button>
          </form>
        </aside>

        <!-- Results -->
        <div class="search-main">
          <div class="search-topbar">
            <button class="btn btn-secondary sidebar-toggle" id="sidebarToggle">☰ Filtros</button>
            <div class="search-bar-inline">
              <input type="text" id="searchBarInline" placeholder="Buscar convocatorias..."
                     value="${escapeHtml(currentFilters.q || '')}" maxlength="200">
              <button id="searchBtnInline" class="btn btn-primary">Buscar</button>
            </div>
            <button id="saveSearchBtn" class="btn btn-success" title="Guardar búsqueda actual">💾 Guardar búsqueda</button>
          </div>

          <div id="searchResults" class="search-results">
            <div class="loading"><div class="spinner"></div>Cargando convocatorias...</div>
          </div>

          <div id="searchPagination" class="pagination"></div>
        </div>
      </div>
    `;

    bindEvents(container);
    await loadFacetas(container);
    await doSearch(container);
  }

  function bindEvents(container) {
    const filterForm = container.querySelector('#filterForm');
    const clearBtn = container.querySelector('#clearFilters');
    const sidebarToggle = container.querySelector('#sidebarToggle');
    const sidebarClose = container.querySelector('#sidebarClose');
    const sidebar = container.querySelector('#searchSidebar');
    const searchBtnInline = container.querySelector('#searchBtnInline');
    const searchBarInline = container.querySelector('#searchBarInline');
    const filterQ = container.querySelector('#filterQ');

    // Mobile sidebar
    sidebarToggle.addEventListener('click', () => sidebar.classList.add('open'));
    sidebarClose.addEventListener('click', () => sidebar.classList.remove('open'));

    // Search from top bar
    searchBtnInline.addEventListener('click', () => {
      filterQ.value = searchBarInline.value;
      filterForm.dispatchEvent(new Event('submit'));
    });
    searchBarInline.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        filterQ.value = searchBarInline.value;
        filterForm.dispatchEvent(new Event('submit'));
      }
    });

    // Filter form submit
    filterForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      currentPage = 1;
      currentFilters = collectFilters(container);
      sidebar.classList.remove('open');
      await doSearch(container);
    });

    clearBtn.addEventListener('click', () => {
      container.querySelectorAll('#filterForm input, #filterForm select').forEach(el => {
        if (el.tagName === 'SELECT') el.value = '';
        else if (el.type !== 'submit' && el.type !== 'button') el.value = '';
      });
      currentPage = 1;
      currentFilters = { limit: 20 };
      doSearch(container);
    });

    // Save search button
    const saveSearchBtn = container.querySelector('#saveSearchBtn');
    saveSearchBtn.addEventListener('click', async () => {
      const filters = collectFilters(container);
      // Remove pagination/limit from saved filters
      delete filters.limit;
      delete filters.page;

      // Check at least one filter is active
      const active = Object.entries(filters).filter(([k, v]) => v && v !== '' && k !== 'limit' && k !== 'page');
      if (!active.length) {
        showToast('Aplica al menos un filtro antes de guardar la búsqueda.', 'error');
        return;
      }

      // Build a descriptive default name
      const parts = [];
      if (filters.q) parts.push(`"${filters.q.substring(0, 30)}"`);
      if (filters.departamento) parts.push(filters.departamento);
      if (filters.modalidad) parts.push(filters.modalidad);
      if (filters.estado) parts.push(filters.estado);
      const defaultName = parts.length ? parts.slice(0, 3).join(' · ') : 'Búsqueda sin nombre';
      const name = prompt('Nombre para esta búsqueda:', defaultName);
      if (!name || !name.trim()) return;

      try {
        await API.post('/api/saved-searches', {
          nombre: name.trim(),
          filtros_json: filters,
        });
        showToast(`Búsqueda "${name.trim()}" guardada.`, 'success');
      } catch (e) {
        showToast(e.message, 'error');
      }
    });
  }

  function collectFilters(container) {
    return {
      q: container.querySelector('#filterQ').value.trim(),
      entidad: container.querySelector('#filterEntidad').value.trim(),
      departamento: container.querySelector('#filterDepto').value,
      modalidad: container.querySelector('#filterModalidad').value,
      estado: container.querySelector('#filterEstado').value,
      fecha_desde: container.querySelector('#filterFechaDesde').value,
      fecha_hasta: container.querySelector('#filterFechaHasta').value,
      cuantia_min: container.querySelector('#filterCuantiaMin').value || undefined,
      cuantia_max: container.querySelector('#filterCuantiaMax').value || undefined,
      adjudicado: container.querySelector('#filterAdjudicado').value,
      limit: 20,
      page: currentPage,
    };
  }

  async function loadFacetas(container) {
    try {
      const { data } = await API.get('/api/convocatorias/facetas');
      facetas = data;

      populateSelect(container.querySelector('#filterDepto'), data.departamentos || []);
      populateSelect(container.querySelector('#filterModalidad'), data.modalidades || []);
      populateSelect(container.querySelector('#filterEstado'), data.estados || []);

      // Set preloaded values
      if (currentFilters.departamento) container.querySelector('#filterDepto').value = currentFilters.departamento;
      if (currentFilters.modalidad) container.querySelector('#filterModalidad').value = currentFilters.modalidad;
      if (currentFilters.estado) container.querySelector('#filterEstado').value = currentFilters.estado;
    } catch (e) {
      console.warn('Facetas no disponibles:', e.message);
    }
  }

  function populateSelect(select, items) {
    if (!select) return;
    items.forEach(item => {
      const opt = document.createElement('option');
      opt.value = item;
      opt.textContent = item;
      select.appendChild(opt);
    });
  }

  async function doSearch(container) {
    const resultsEl = container.querySelector('#searchResults');
    const paginationEl = container.querySelector('#searchPagination');
    resultsEl.innerHTML = '<div class="loading"><div class="spinner"></div>Buscando...</div>';
    paginationEl.innerHTML = '';

    // Filter empty values
    const params = {};
    for (const [k, v] of Object.entries(currentFilters)) {
      if (v !== '' && v !== undefined && v !== null) params[k] = v;
    }
    params.page = currentPage;

    try {
      const { data } = await API.get('/api/convocatorias/search', params);

      // Load bookmarks for this user
      await loadBookmarks();

      // Highlight saved
      const items = data.items || [];
      items.forEach(item => {
        if (bookmarkedIds.has(item.id)) {
          item._is_bookmarked = true;
        }
      });

      renderResults(resultsEl, items, data);
      renderPagination(paginationEl, data, container);
    } catch (e) {
      resultsEl.innerHTML = `<div class="error-state">⚠️ ${escapeHtml(e.message)}</div>`;
    }
  }

  async function loadBookmarks() {
    if (!window.isLoggedIn()) return;
    try {
      const { data } = await API.get('/api/bookmarks');
      bookmarkedIds = new Set((data.items || []).map(b => b.proceso_id));
    } catch (e) { /* silently fail */ }
  }

  function renderResults(el, items, data) {
    if (!items.length) {
      el.innerHTML = '<div class="empty-state">🔍 No se encontraron convocatorias con esos filtros.</div>';
      return;
    }

    const rows = items.map(item => {
      const isBookmarked = item._is_bookmarked || item.is_bookmarked;
      const precio = item.precio_base
        ? new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(item.precio_base)
        : '—';
      const fecha = item.fecha_publicacion
        ? new Date(item.fecha_publicacion).toLocaleDateString('es-CO')
        : '—';

      return `
        <article class="result-card">
          <div class="result-header">
            <h3 class="result-title">
              <a href="#detail/${escapeHtml(item.id)}">${escapeHtml(item.titulo || 'Sin título')}</a>
            </h3>
            <span class="result-estado badge badge-${(item.estado || '').toLowerCase()}">${escapeHtml(item.estado || '—')}</span>
          </div>
          <div class="result-meta">
            <span>🏢 ${escapeHtml(item.entidad || '—')}</span>
            <span>📍 ${escapeHtml(item.departamento || '—')}</span>
            <span>📋 ${escapeHtml(item.modalidad || '—')}</span>
            <span>💰 ${precio}</span>
            <span>📅 ${fecha}</span>
          </div>
          <div class="result-actions">
            <a href="#detail/${escapeHtml(item.id)}" class="btn btn-secondary btn-sm">Ver Detalle</a>
            ${isBookmarked
              ? `<button class="btn btn-danger btn-sm" data-bm-action="remove" data-pid="${escapeHtml(item.id)}">★ Quitar</button>`
              : `<button class="btn btn-success btn-sm" data-bm-action="add" data-pid="${escapeHtml(item.id)}">☆ Guardar</button>`
            }
          </div>
        </article>
      `;
    }).join('');

    el.innerHTML = `
      <div class="results-count">${data.total || 0} resultados encontrados</div>
      ${rows}
    `;

    // Bookmark button events
    el.querySelectorAll('[data-bm-action]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const pid = btn.dataset.pid;
        if (btn.dataset.bmAction === 'add') {
          try {
            await API.post('/api/bookmarks', { proceso_id: pid });
            showToast('Convocatoria guardada en bookmarks.', 'success');
            btn.textContent = '★ Quitar';
            btn.className = 'btn btn-danger btn-sm';
            btn.dataset.bmAction = 'remove';
            bookmarkedIds.add(pid);
          } catch (e) {
            showToast(e.message, 'error');
          }
        } else {
          if (!confirm('¿Quitar este bookmark?')) return;
          try {
            const { data: bmList } = await API.get('/api/bookmarks');
            const bm = (bmList.items || []).find(b => b.proceso_id === pid);
            if (bm) {
              await API.delete(`/api/bookmarks/${bm.bookmark_id}`);
              showToast('Bookmark eliminado.', 'success');
              btn.textContent = '☆ Guardar';
              btn.className = 'btn btn-success btn-sm';
              btn.dataset.bmAction = 'add';
              bookmarkedIds.delete(pid);
            }
          } catch (e) {
            showToast(e.message, 'error');
          }
        }
      });
    });
  }

  function renderPagination(el, data, container) {
    if (!data.pages || data.pages <= 1) return;
    const { page, pages } = data;

    let html = '';
    html += `<button class="btn btn-secondary btn-sm" ${page <= 1 ? 'disabled' : ''} data-page="${page - 1}">← Anterior</button>`;
    html += `<span class="page-indicator">Pág. ${page} de ${pages}</span>`;
    html += `<button class="btn btn-secondary btn-sm" ${page >= pages ? 'disabled' : ''} data-page="${page + 1}">Siguiente →</button>`;

    el.innerHTML = html;

    el.querySelectorAll('[data-page]').forEach(btn => {
      btn.addEventListener('click', () => {
        currentPage = parseInt(btn.dataset.page);
        doSearch(container);
        document.querySelector('#view').scrollIntoView({ behavior: 'smooth' });
      });
    });
  }

  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  return { render, escapeHtml };
})();
