/**
 * bookmarks.js — Vista de gestión de bookmarks (listar, eliminar).
 */
const BookmarksView = (() => {
  async function render(container) {
    container.innerHTML = `
      <div class="page">
        <h2 class="page-title">⭐ Mis Bookmarks</h2>
        <div id="bookmarksContent" class="loading"><div class="spinner"></div>Cargando bookmarks...</div>
      </div>
    `;

    await load(container);
  }

  async function load(container) {
    const contentEl = container.querySelector('#bookmarksContent');

    try {
      const { data } = await API.get('/api/bookmarks');
      const items = data.items || [];

      if (!items.length) {
        contentEl.innerHTML = `
          <div class="empty-state">
            📌 Aún no tienes bookmarks.<br>
            <a href="#search" class="btn btn-primary" style="margin-top:1rem">Buscar Convocatorias</a>
          </div>
        `;
        return;
      }

      const rows = items.map(bm => {
        const conv = bm.convocatoria;
        if (bm.no_disponible || !conv) {
          return `
            <article class="result-card">
              <div class="result-header">
                <h3 class="result-title">${escapeHtml(bm.proceso_id)}</h3>
                <span class="badge badge-error">No disponible</span>
              </div>
              <p style="color:#888;margin:0.5rem 0">${escapeHtml(bm.mensaje || 'Convocatoria no disponible en SECOP.')}</p>
              <div class="result-meta">
                <span>📝 ${escapeHtml(bm.nota || 'Sin nota')}</span>
                <span>📅 ${new Date(bm.created_at).toLocaleDateString('es-CO')}</span>
              </div>
              <div class="result-actions">
                <button class="btn btn-danger btn-sm" data-delete="${bm.bookmark_id}">🗑️ Eliminar</button>
              </div>
            </article>
          `;
        }

        const precio = conv.precio_base
          ? new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(conv.precio_base)
          : '—';

        return `
          <article class="result-card">
            <div class="result-header">
              <h3 class="result-title">
                <a href="#detail/${escapeHtml(conv.id || bm.proceso_id)}">${escapeHtml(conv.titulo || bm.proceso_id)}</a>
              </h3>
              <span class="badge badge-${(conv.estado || '').toLowerCase()}">${escapeHtml(conv.estado || '—')}</span>
            </div>
            <div class="result-meta">
              <span>🏢 ${escapeHtml(conv.entidad || '—')}</span>
              <span>📍 ${escapeHtml(conv.departamento || '—')}</span>
              <span>📋 ${escapeHtml(conv.modalidad || '—')}</span>
              <span>💰 ${precio}</span>
            </div>
            ${bm.nota ? `<p class="bookmark-note">📝 Nota: ${escapeHtml(bm.nota)}</p>` : ''}
            <div class="result-actions">
              <a href="#detail/${escapeHtml(conv.id || bm.proceso_id)}" class="btn btn-secondary btn-sm">Ver Detalle</a>
              <button class="btn btn-danger btn-sm" data-delete="${bm.bookmark_id}">🗑️ Eliminar</button>
            </div>
          </article>
        `;
      }).join('');

      contentEl.innerHTML = `
        <div class="results-count">${items.length} bookmarks</div>
        ${rows}
      `;

      // Delete handlers
      contentEl.querySelectorAll('[data-delete]').forEach(btn => {
        btn.addEventListener('click', async () => {
          const id = btn.dataset.delete;
          if (!confirm('¿Eliminar este bookmark?')) return;
          try {
            await API.delete(`/api/bookmarks/${id}`);
            showToast('Bookmark eliminado.', 'success');
            load(container);
          } catch (e) {
            showToast(e.message, 'error');
          }
        });
      });
    } catch (e) {
      contentEl.innerHTML = `<div class="error-state">⚠️ ${escapeHtml(e.message)}</div>`;
    }
  }

  function escapeHtml(str) {
    if (!str) return '';
    return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  return { render };
})();
