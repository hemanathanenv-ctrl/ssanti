/**
 * Eco Incident Hub — Enterprise Human Review & Disambiguation Workspace
 */

const stream = document.querySelector('#reviewItemsStream');
const badge = document.querySelector('#pendingCountBadge');
const feedbackSlot = document.querySelector('#reviewActionFeedback');

async function loadReviewQueue() {
  try {
    const res = await fetch('/api/incidents/reviews/pending');
    if (!res.ok) throw new Error('API returned ' + res.status);
    const { data } = await res.json();

    const items = data || [];
    badge.textContent = `${items.length} Pending Review(s)`;

    if (!items.length) {
      stream.innerHTML = `
        <div class="card-enterprise">
          <div class="empty-state-enterprise" style="padding:4rem 2rem;">
            <div style="width:48px;height:48px;border-radius:50%;background:var(--accent-emerald-subtle);color:var(--accent-mint);display:flex;align-items:center;justify-content:center;margin:0 auto 1rem;">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg>
            </div>
            <h2 style="font-size:1.125rem;font-weight:700;color:var(--text-primary);margin-bottom:0.35rem;">Review Queue is Clear</h2>
            <p style="font-size:0.8125rem;color:var(--text-secondary);max-width:480px;margin:0 auto 1.5rem auto;">
              All report correlations have been adjudicated. Reports meeting the high-confidence threshold (&ge; 0.65) were merged automatically, while independent reports established separate incident boundaries.
            </p>
            <div class="d-flex justify-content-center gap-2">
              <a href="incidents.html" class="btn-enterprise btn-secondary-enterprise">
                Inspect All Incidents &rarr;
              </a>
              <a href="reports.html" class="btn-enterprise btn-emerald">
                Submit New Telemetry +
              </a>
            </div>
          </div>
        </div>
      `;
      return;
    }

    stream.innerHTML = `
      <div class="alert-enterprise alert-info-enterprise mb-4">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>
        <div style="flex:1;">
          <strong>Uncertainty Adjudication Protocol:</strong> Compare incoming telemetry against candidate representative reports. Confirming links the report permanently. Rejecting creates an independent incident and recalculates boundaries, preserving 100% of original submissions.
        </div>
      </div>

      <div style="display:flex;flex-direction:column;gap:1.5rem;">
        ${items.map(renderComparisonCard).join('')}
      </div>
    `;

    // Attach Confirm / Reject Handlers
    document.querySelectorAll('.btn-confirm-review').forEach(btn => {
      btn.onclick = () => handleReviewDecision(btn.dataset.reportId, 'confirm');
    });

    document.querySelectorAll('.btn-reject-review').forEach(btn => {
      btn.onclick = () => handleReviewDecision(btn.dataset.reportId, 'reject');
    });

  } catch (err) {
    console.error('Failed to load review queue:', err);
    stream.innerHTML = `
      <div class="alert-enterprise alert-danger-enterprise">
        ${icons.alert} Failed to connect to review queue. Please verify database availability.
      </div>
    `;
  }
}

function renderComparisonCard(item) {
  const scoreVal = item.correlation_score != null ? Number(item.correlation_score).toFixed(2) : '—';
  const geoSim = item.geographic_similarity != null ? Number(item.geographic_similarity).toFixed(2) : '—';
  const distKm = item.distance_km != null ? Number(item.distance_km).toFixed(2) : '—';
  const tempSim = item.temporal_similarity != null ? Number(item.temporal_similarity).toFixed(2) : '—';
  const timeHours = item.time_difference_hours != null ? Number(item.time_difference_hours).toFixed(1) : '—';
  const textSim = item.semantic_similarity != null ? Number(item.semantic_similarity).toFixed(2) : '—';

  return `
    <div class="card-enterprise" style="border-top:2px solid var(--accent-amber);">
      <!-- Card Header -->
      <div class="card-header-enterprise" style="background:var(--bg-card-subtle);">
        <div class="d-flex align-items-center gap-2">
          <span class="badge-pill badge-decision-review">${icons.alert} Flagged Correlation</span>
          <strong style="color:var(--text-primary);font-size:0.875rem;">
            Report #${escapeHtml(String(item.report_id))} &rarr; Proposed to join Incident #${escapeHtml(String(item.consolidated_incident_id))}
          </strong>
        </div>
        <span style="font-size:0.6875rem;color:var(--text-muted);font-family:var(--font-mono);">
          Flagged ${timeAgo(item.linked_at)} (${date(item.linked_at)})
        </span>
      </div>

      <!-- Comparison Workspace Body (3-Column Layout) -->
      <div class="card-body-enterprise">
        <div class="review-comparison-grid">
          
          <!-- Panel 1: Incoming Report Telemetry -->
          <div class="comparison-panel panel-incoming">
            <div class="d-flex align-items-center justify-content-between mb-2">
              <span style="font-size:0.6875rem;font-weight:700;text-transform:uppercase;color:var(--accent-amber);">
                Incoming Telemetry
              </span>
              <span class="chip-coord">Report #${escapeHtml(String(item.report_id))}</span>
            </div>

            <h3 style="font-size:0.9375rem;font-weight:600;color:var(--text-primary);margin:0 0 0.5rem 0;">
              ${escapeHtml(item.report_title)}
            </h3>

            <div class="d-flex flex-wrap align-items-center gap-2 mb-2">
              ${categoryBadge(item.report_category)}
              <span class="chip-coord">${icons.location} ${Number(item.report_latitude).toFixed(4)}, ${Number(item.report_longitude).toFixed(4)}</span>
            </div>

            <div style="font-size:0.8125rem;color:var(--text-secondary);background:var(--bg-canvas);border:1px solid var(--border-subtle);border-radius:6px;padding:0.75rem;line-height:1.5;margin-bottom:0.75rem;flex:1;">
              ${escapeHtml(item.report_description)}
            </div>

            <div style="font-size:0.6875rem;color:var(--text-muted);">
              <div>Time: <strong style="color:var(--text-secondary);">${date(item.report_incident_time)}</strong></div>
              <div>Source: <strong style="color:var(--text-secondary);">${escapeHtml(item.report_source || 'Anonymous')}</strong></div>
            </div>
          </div>

          <!-- Panel 2: Candidate Incident Representative -->
          <div class="comparison-panel panel-candidate">
            <div class="d-flex align-items-center justify-content-between mb-2">
              <span style="font-size:0.6875rem;font-weight:700;text-transform:uppercase;color:var(--accent-cyan);">
                Candidate Event Anchor
              </span>
              <span class="chip-coord">Incident #${escapeHtml(String(item.consolidated_incident_id))}</span>
            </div>

            <h3 style="font-size:0.9375rem;font-weight:600;color:var(--text-primary);margin:0 0 0.5rem 0;">
              <a href="incident-details.html?id=${encodeURIComponent(item.consolidated_incident_id)}" style="color:var(--text-primary);" target="_blank" title="Inspect full incident workspace">
                ${escapeHtml(item.incident_title || 'Consolidated Incident')} ${icons.external}
              </a>
            </h3>

            <div class="d-flex flex-wrap align-items-center gap-2 mb-2">
              ${categoryBadge(item.candidate_category || item.report_category)}
              ${statusBadge(item.incident_status || 'Open')}
            </div>

            <div style="font-size:0.8125rem;color:var(--text-secondary);background:var(--bg-canvas);border:1px solid var(--border-subtle);border-radius:6px;padding:0.75rem;line-height:1.5;margin-bottom:0.75rem;flex:1;">
              ${escapeHtml(item.candidate_description || 'Candidate anchor report description.')}
            </div>

            <div style="font-size:0.6875rem;color:var(--text-muted);">
              <div>Candidate Time: <strong style="color:var(--text-secondary);">${date(item.candidate_incident_time)}</strong></div>
              <div>Candidate Report: <strong style="color:var(--text-secondary);">#${escapeHtml(String(item.candidate_report_id || '—'))}</strong></div>
            </div>
          </div>

          <!-- Panel 3: Multi-Signal Evidence & Actions -->
          <div class="comparison-panel panel-metrics">
            <span style="font-size:0.6875rem;font-weight:700;text-transform:uppercase;color:var(--text-secondary);margin-bottom:0.5rem;display:block;">
              Correlation Evidence Telemetry
            </span>

            <div style="text-align:center;background:var(--bg-card);border:1px solid var(--border-subtle);border-radius:6px;padding:0.75rem;margin-bottom:1rem;">
              <div style="font-size:0.6875rem;color:var(--text-muted);text-transform:uppercase;">Combined Score (C)</div>
              <div style="font-size:1.75rem;font-weight:700;font-family:var(--font-mono);color:var(--accent-amber);">
                ${scoreVal}
              </div>
              <div style="font-size:0.6875rem;color:var(--text-muted);">Review Threshold: [0.50, 0.65)</div>
            </div>

            <div class="evidence-meter-container mb-3">
              ${renderScoreMeter('Geographic (G)', item.geographic_similarity, `${distKm} km`)}
              ${renderScoreMeter('Temporal (T)', item.temporal_similarity, `${timeHours} h`)}
              ${renderScoreMeter('Lexical (S)', item.semantic_similarity, 'Jaccard')}
            </div>

            <div style="font-size:0.6875rem;color:var(--text-muted);font-style:italic;line-height:1.4;margin-bottom:1.25rem;">
              "${escapeHtml(item.reason)}"
            </div>

            <div style="margin-top:auto;display:flex;flex-direction:column;gap:0.5rem;">
              <button class="btn-enterprise btn-emerald w-100 btn-confirm-review" data-report-id="${escapeHtml(String(item.report_id))}">
                ${icons.check} Confirm Association
              </button>
              <button class="btn-enterprise btn-danger-outline w-100 btn-reject-review" data-report-id="${escapeHtml(String(item.report_id))}">
                ${icons.x} Reject (Separate Incident)
              </button>
            </div>
          </div>

        </div>
      </div>
    </div>
  `;
}

async function handleReviewDecision(reportId, action) {
  feedbackSlot.innerHTML = `
    <div class="alert-enterprise alert-info-enterprise">
      ${icons.refresh} Submitting ${action} adjudication for report #${escapeHtml(reportId)}…
    </div>
  `;

  try {
    const res = await fetch(`/api/incidents/reviews/${encodeURIComponent(reportId)}/${action}`, {
      method: 'POST'
    });
    const result = await res.json();
    if (!res.ok) throw new Error(result.error || 'Adjudication action failed.');

    feedbackSlot.innerHTML = `
      <div class="alert-enterprise alert-success-enterprise">
        ${icons.check}
        <div style="flex:1;">
          <strong>Adjudication Confirmed:</strong> ${escapeHtml(result.message)}
        </div>
      </div>
    `;

    // Refresh review queue & shell counter
    await loadReviewQueue();
    fetchPendingCount();

  } catch (err) {
    feedbackSlot.innerHTML = `
      <div class="alert-enterprise alert-danger-enterprise">
        ${icons.alert}
        <div style="flex:1;">${escapeHtml(err.message)}</div>
      </div>
    `;
  }
}

document.addEventListener('DOMContentLoaded', () => {
  initAppShell('reviews');
  loadReviewQueue();

  const refreshBtn = document.querySelector('#refreshQueueBtn');
  if (refreshBtn) {
    refreshBtn.onclick = () => {
      refreshBtn.disabled = true;
      loadReviewQueue().finally(() => {
        setTimeout(() => refreshBtn.disabled = false, 500);
      });
    };
  }
});
