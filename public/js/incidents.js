/**
 * Eco Incident Hub — Enterprise Incident Explorer
 */

let currentPage = 1;
const pageSize = 10;
let totalIncidents = 0;

const form = document.querySelector('#filtersForm');
const tbody = document.querySelector('#incidentsTableBody');
const noResults = document.querySelector('#noResultsState');
const totalBadge = document.querySelector('#totalCountBadge');
const pageSummary = document.querySelector('#paginationSummary');
const prevBtn = document.querySelector('#prevBtn');
const nextBtn = document.querySelector('#nextBtn');

async function loadIncidents() {
  const formData = new FormData(form);
  const q = new URLSearchParams(formData);
  q.set('page', currentPage);
  q.set('limit', pageSize);

  tbody.innerHTML = `<tr><td colspan="8" class="empty-state-enterprise">Loading matching incidents…</td></tr>`;
  noResults.style.display = 'none';

  try {
    const res = await fetch('/api/incidents?' + q.toString());
    if (!res.ok) throw new Error('API returned ' + res.status);
    const result = await res.json();

    const items = result.data || [];
    totalIncidents = result.pagination?.total ?? items.length;

    totalBadge.textContent = `${totalIncidents} Incident(s) Found`;

    if (!items.length) {
      tbody.innerHTML = '';
      noResults.style.display = 'block';
      updatePaginationControls(0);
      return;
    }

    noResults.style.display = 'none';
    tbody.innerHTML = items.map(inc => {
      const lat = Number(inc.latitude).toFixed(4);
      const lon = Number(inc.longitude).toFixed(4);
      const firstDate = date(inc.first_reported_at);
      const lastDate = date(inc.last_reported_at);
      const isMultiReport = Number(inc.report_count) > 1;

      return `
        <tr>
          <td style="font-family:var(--font-mono);font-weight:700;color:var(--text-muted);">
            #${escapeHtml(String(inc.id))}
          </td>
          <td>
            <a href="incident-details.html?id=${encodeURIComponent(inc.id)}" style="font-weight:600;color:var(--text-primary);font-size:0.875rem;display:block;margin-bottom:0.25rem;">
              ${escapeHtml(inc.title)}
            </a>
            ${categoryBadge(inc.category)}
          </td>
          <td>
            <span class="chip-coord">
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg>
              ${lat}, ${lon}
            </span>
          </td>
          <td style="font-size:0.75rem;">
            <div style="color:var(--text-secondary);">First: <strong>${firstDate}</strong></div>
            <div style="color:var(--text-muted);">Last: ${lastDate}</div>
          </td>
          <td>
            <span class="chip-coord" style="font-weight:600;color:${isMultiReport ? 'var(--accent-mint)' : 'var(--text-secondary)'};">
              ${escapeHtml(String(inc.report_count))} report(s)
            </span>
          </td>
          <td>
            ${formatScore(inc.average_score)}
          </td>
          <td>
            ${statusBadge(inc.status)}
          </td>
          <td style="text-align:right;">
            <a href="incident-details.html?id=${encodeURIComponent(inc.id)}" class="btn-enterprise btn-secondary-enterprise btn-sm-enterprise">
              Inspect &rarr;
            </a>
          </td>
        </tr>
      `;
    }).join('');

    updatePaginationControls(totalIncidents);
  } catch (err) {
    console.error('Failed to load incidents:', err);
    tbody.innerHTML = `<tr><td colspan="8" class="empty-state-enterprise" style="color:var(--accent-red);">Failed to load incidents. Please verify database connection.</td></tr>`;
  }
}

function updatePaginationControls(total) {
  const maxPages = Math.max(1, Math.ceil(total / pageSize));
  pageSummary.textContent = `Page ${currentPage} of ${maxPages} (${total} total incidents)`;
  prevBtn.disabled = (currentPage <= 1);
  nextBtn.disabled = (currentPage >= maxPages);
}

document.addEventListener('DOMContentLoaded', () => {
  initAppShell('incidents');
  loadIncidents();

  form.addEventListener('submit', e => {
    e.preventDefault();
    currentPage = 1;
    loadIncidents();
  });

  const resetBtn = document.querySelector('#resetFiltersBtn');
  if (resetBtn) {
    resetBtn.onclick = () => {
      form.reset();
      currentPage = 1;
      loadIncidents();
    };
  }

  prevBtn.onclick = () => {
    if (currentPage > 1) {
      currentPage--;
      loadIncidents();
    }
  };

  nextBtn.onclick = () => {
    currentPage++;
    loadIncidents();
  };
});
