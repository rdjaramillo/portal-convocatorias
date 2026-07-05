/**
 * detail.js — Vista de detalle de una convocatoria.
 */
const DetailView = (() => {
  async function render(container, procesoId) {
    container.innerHTML = `
      <div class="detail-page">
        <a href="#search" class="back-link">← Volver a resultados</a>
        <div id="detailContent" class="loading"><div class="spinner"></div>Cargando detalle...</div>
      </div>
    `;

    await loadDetail(container, procesoId);
  }

  async function loadDetail(container, procesoId) {
    const contentEl = container.querySelector('#detailContent');

    try {
      const { data } = await API.get(`/api/convocatorias/${procesoId}`);

      const fields = [
        { label: 'Entidad', key: 'entidad', icon: '🏢' },
        { label: 'NIT Entidad', key: 'nit_entidad', icon: '📋' },
        { label: 'Departamento', key: 'departamento', icon: '📍' },
        { label: 'Ciudad', key: 'ciudad', icon: '🏙️' },
        { label: 'Modalidad', key: 'modalidad', icon: '📝' },
        { label: 'Estado', key: 'estado', icon: '📊' },
        { label: 'Fase', key: 'fase', icon: '🔄' },
        { label: 'Tipo de Contrato', key: 'tipo_contrato', icon: '📄' },
        { label: 'Presupuesto Base', key: 'precio_base', icon: '💰', format: formatMoney },
        { label: 'Valor Adjudicado', key: 'valor_adjudicado', icon: '💵', format: formatMoney },
        { label: 'Adjudicado', key: 'adjudicado', icon: '✅', format: v => v ? 'Sí' : 'No' },
        { label: 'Proveedor', key: 'proveedor', icon: '👤' },
        { label: 'NIT Proveedor', key: 'nit_proveedor', icon: '📋' },
        { label: 'Duración', key: 'duracion', icon: '⏱️', format: v => v ? `${v} ${data.unidad_duracion || ''}`.trim() : null },
        { label: 'Fecha Publicación', key: 'fecha_publicacion', icon: '📅', format: formatDate },
        { label: 'Última Actualización', key: 'fecha_ultima_actualizacion', icon: '🕐', format: formatDate },
        { label: 'Fecha Adjudicación', key: 'fecha_adjudicacion', icon: '📆', format: formatDate },
        { label: 'Categoría UNSPSC', key: 'categoria_unspsc', icon: '🏷️' },
        { label: 'Lotes', key: 'lotes', icon: '📦' },
        { label: 'Proveedores Invitados', key: 'proveedores_invitados', icon: '👥' },
        { label: 'Estado Apertura', key: 'estado_apertura', icon: '🔓' },
        { label: 'Subtipo Contrato', key: 'subtipo_contrato', icon: '📑' },
      ];

      const rows = fields
        .filter(f => data[f.key] !== null && data[f.key] !== undefined && data[f.key] !== '')
        .map(f => {
          const val = f.format ? f.format(data[f.key]) : data[f.key];
          return `<div class="detail-field"><span class="detail-icon">${f.icon}</span><span class="detail-label">${f.label}:</span><span class="detail-value">${escapeHtml(String(val))}</span></div>`;
        }).join('');

      const urlSecop = data.url_secop
        ? `<a href="${escapeHtml(data.url_secop)}" target="_blank" rel="noopener" class="btn btn-primary secop-link">🔗 Ver en SECOP II</a>`
        : '';

      contentEl.innerHTML = `
        <div class="detail-card">
          <h2 class="detail-title">${escapeHtml(data.titulo || 'Sin título')}</h2>
          ${data.descripcion ? `<p class="detail-desc">${escapeHtml(data.descripcion)}</p>` : ''}
          <div class="detail-grid">${rows}</div>
          <div class="detail-actions">
            ${urlSecop}
            <button class="btn btn-secondary" id="detailBackBtn">← Volver</button>
          </div>
        </div>
      `;

      container.querySelector('#detailBackBtn').addEventListener('click', () => {
        window.location.hash = 'search';
      });
    } catch (e) {
      contentEl.innerHTML = `<div class="error-state">⚠️ ${escapeHtml(e.message)}</div>`;
    }
  }

  function formatMoney(v) {
    return new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(v);
  }

  function formatDate(v) {
    return new Date(v).toLocaleDateString('es-CO', { year: 'numeric', month: 'long', day: 'numeric' });
  }

  function escapeHtml(str) {
    if (!str) return '';
    return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  return { render };
})();
