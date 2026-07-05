/**
 * saved-searches.js — Vista de búsquedas guardadas (listar, ejecutar, eliminar).
 */
const SavedSearchesView = (() => {
  async function render(container) {
    container.innerHTML = `
      <div class="page">
        <h2 class="page-title">🔍 Búsquedas Guardadas</h2>
        <div id="savedSearchesContent" class="loading"><div class="spinner"></div>Cargando búsquedas guardadas...</div>
      </div>
    `;

    await load(container);
  }

  async function load(container) {
    const contentEl = container.querySelector('#savedSearchesContent');

    try {
      const { data } = await API.get('/api/saved-searches');
      const items = data.items || [];

      if (!items.length) {
        contentEl.innerHTML = `
          <div class="empty-state">
            🔎 Aún no tienes búsquedas guardadas.<br>
            <span style="color:#888;font-size:0.9rem">Realiza una búsqueda y guárdala desde la página de resultados.</span>
          </div>
        `;
        return;
      }

      const rows = items.map(ss => {
        const filtros = ss.filtros_json || {};
        const tags = [];
        if (filtros.q) tags.push(`📝 "${filtros.q}"`);
        if (filtros.departamento) tags.push(`📍 ${filtros.departamento}`);
        if (filtros.modalidad) tags.push(`📋 ${filtros.modalidad}`);
        if (filtros.estado) tags.push(`📊 ${filtros.estado}`);
        if (filtros.adjudicado) tags.push(`✅ Adjudicado: ${filtros.adjudicado}`);

        return `
          <article class="result-card">
            <div class="result-header">
              <h3 class="result-title">${escapeHtml(ss.nombre)}</h3>
            </div>
            <div class="result-meta">
              ${tags.map(t => `<span>${escapeHtml(t)}</span>`).join('') || '<span>Sin filtros específicos</span>'}
            </div>
            <div style="color:#888;font-size:0.85rem;margin-top:0.3rem">
              Creada: ${new Date(ss.created_at).toLocaleDateString('es-CO')}
            </div>
            <div class="result-actions">
              <button class="btn btn-primary btn-sm" data-execute="${ss.id}">▶️ Ejecutar</button>
              <button class="btn btn-danger btn-sm" data-delete="${ss.id}">🗑️ Eliminar</button>
            </div>
          </article>
        `;
      }).join('');

      contentEl.innerHTML = `
        <div class="results-count">${items.length} búsquedas guardadas</div>
        ${rows}
      `;

      // Execute
      contentEl.querySelectorAll('[data-execute]').forEach(btn => {
        btn.addEventListener('click', async () => {
          const id = btn.dataset.execute;
          btn.textContent = '⏳ Ejecutando...';
          btn.disabled = true;
          try {
            const { data: result } = await API.get(`/api/saved-searches/${id}/execute`);
            // Navigate to search with first result's filters or just show results
            // For simplicity, redirect to search with the saved search's q param
            const ss = items.find(s => s.id == id);
            if (ss && ss.filtros_json) {
              const params = new URLSearchParams();
              for (const [k, v] of Object.entries(ss.filtros_json)) {
                if (v) params.append(k, v);
              }
              window.location.hash = `search?${params.toString()}`;
            }
          } catch (e) {
            showToast(e.message, 'error');
            btn.textContent = '▶️ Ejecutar';
            btn.disabled = false;
          }
        });
      });

      // Delete
      contentEl.querySelectorAll('[data-delete]').forEach(btn => {
        btn.addEventListener('click', async () => {
          const id = btn.dataset.delete;
          if (!confirm('¿Eliminar esta búsqueda guardada?')) return;
          try {
            await API.delete(`/api/saved-searches/${id}`);
            showToast('Búsqueda guardada eliminada.', 'success');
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
