/**
 * Eco Incident Hub — Enterprise Incident Investigation Workspace
 */

const incidentId = new URLSearchParams(location.search).get('id');
const container = document.querySelector('#detailsContainer');
const breadcrumbId = document.querySelector('#headerBreadcrumbId');

async function loadIncidentDetails() {
  if (!incidentId) {
    container.innerHTML = `
      <div class="alert-enterprise alert-danger-enterprise">
        ${icons.alert} No incident ID provided in URL parameter. <a href="incidents.html" style="margin-left:0.5rem;text-decoration:underline;">Return to Explorer</a>
      </div>
    `;
    return;
  }

  if (breadcrumbId) {
    breadcrumbId.textContent = `Incident #${incidentId}`;
  }

  try {
    const res = await fetch('/api/incidents/' + encodeURIComponent(incidentId));
    if (!res.ok) {
      if (res.status === 404) throw new Error(`Consolidated Incident #${incidentId} was not found in the database.`);
      throw new Error(`Failed to load incident details (HTTP ${res.status}).`);
    }

    const { data: inc } = await res.json();
    renderIncidentView(inc);

  } catch (err) {
    console.error('Error loading incident details:', err);
    container.innerHTML = `
      <div class="alert-enterprise alert-danger-enterprise">
        ${icons.alert} ${escapeHtml(err.message)}
      </div>
      <a href="incidents.html" class="btn-enterprise btn-secondary-enterprise">&larr; Return to Incidents</a>
    `;
  }
}

function renderIncidentView(inc) {
  const reports = inc.reports || [];
  const firstTime = new Date(inc.first_reported_at);
  const lastTime = new Date(inc.last_reported_at);
  const durationHours = Math.max(0, (lastTime - firstTime) / 3600000).toFixed(1);

  container.innerHTML = `
    <!-- Top Action Feedback Banner -->
    <div id="actionFeedbackSlot"></div>

    <!-- Incident Header Hero Card -->
    <div class="card-enterprise mb-4">
      <div class="card-body-enterprise" style="padding:1.5rem;">
        <div class="d-flex flex-wrap justify-content-between align-items-start gap-3">
          <div style="flex:1;min-width:280px;">
            <div class="d-flex align-items-center gap-2 mb-2">
              <span class="chip-coord" style="font-weight:700;">INCIDENT #${escapeHtml(String(inc.id))}</span>
              ${categoryBadge(inc.category)}
              ${statusBadge(inc.status)}
            </div>
            <h1 style="font-size:1.375rem;font-weight:700;color:var(--text-primary);letter-spacing:-0.02em;margin:0 0 0.5rem 0;">
              ${escapeHtml(inc.title)}
            </h1>
            <div class="d-flex flex-wrap align-items-center gap-3" style="font-size:0.75rem;color:var(--text-secondary);">
              <span class="chip-coord">
                ${icons.location} ${Number(inc.latitude).toFixed(4)}, ${Number(inc.longitude).toFixed(4)}
              </span>
              <span>• Timeline Span: <strong>${durationHours} hours</strong></span>
              <span>• Associated Evidence: <strong>${reports.length} report(s)</strong></span>
            </div>
          </div>

          <!-- Status Modification Selector -->
          <div style="background:var(--bg-surface);padding:0.75rem 1rem;border-radius:6px;border:1px solid var(--border-subtle);min-width:220px;">
            <label class="form-label-enterprise" style="font-size:0.6875rem;" for="incidentStatusDropdown">
              Incident Lifecycle Status
            </label>
            <div class="d-flex align-items-center gap-2">
              <select id="incidentStatusDropdown" class="form-select-enterprise" style="font-size:0.75rem;padding:0.35rem 0.5rem;">
                <option value="Open" ${inc.status === 'Open' ? 'selected' : ''}>Open</option>
                <option value="Under Review" ${inc.status === 'Under Review' ? 'selected' : ''}>Under Review</option>
                <option value="Resolved" ${inc.status === 'Resolved' ? 'selected' : ''}>Resolved</option>
              </select>
              <button id="saveStatusBtn" class="btn-enterprise btn-emerald btn-sm-enterprise" style="height:32px;">
                Update
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- Incident Sub-Bar -->
      <div class="card-header-enterprise" style="background:var(--bg-card-subtle);border-top:1px solid var(--border-subtle);border-bottom:none;padding:0.75rem 1.5rem;font-size:0.75rem;">
        <div style="color:var(--text-secondary);">
          First Reported: <strong style="color:var(--text-primary);">${date(inc.first_reported_at)}</strong>
        </div>
        <div style="color:var(--text-secondary);">
          Latest Evidence: <strong style="color:var(--text-primary);">${date(inc.last_reported_at)}</strong>
        </div>
      </div>
    </div>

    <!-- Associated Original Reports Section -->
    <div class="d-flex justify-content-between align-items-center mb-3">
      <div>
        <h2 style="font-size:1.125rem;font-weight:700;color:var(--text-primary);margin:0;">
          Associated Evidence Records (${reports.length})
        </h2>
        <p style="font-size:0.75rem;color:var(--text-muted);margin:0;">Original, immutable report submissions correlated under this incident.</p>
      </div>
      <span class="chip-coord">Multi-Signal Evidence Log</span>
    </div>

    <!-- Reports Evidence Stream -->
    <div style="display:flex;flex-direction:column;gap:1rem;">
      ${reports.map(rep => renderReportEvidenceCard(rep, inc.id)).join('')}
    </div>
  `;

  // Attach Status Update Handler
  const statusSelect = document.querySelector('#incidentStatusDropdown');
  const saveBtn = document.querySelector('#saveStatusBtn');
  if (saveBtn && statusSelect) {
    saveBtn.onclick = async () => {
      saveBtn.disabled = true;
      saveBtn.textContent = 'Saving…';
      try {
        const resp = await fetch(`/api/incidents/${encodeURIComponent(inc.id)}/status`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: statusSelect.value })
        });
        if (!resp.ok) throw new Error('Status update rejected by server.');
        showActionFeedback('Incident lifecycle status updated to ' + statusSelect.value, 'success');
        setTimeout(loadIncidentDetails, 600);
      } catch (err) {
        showActionFeedback(err.message, 'danger');
      } finally {
        saveBtn.disabled = false;
        saveBtn.textContent = 'Update';
      }
    };
  }

  // Attach Confirm / Reject Handlers
  document.querySelectorAll('.btn-confirm-assoc').forEach(btn => {
    btn.onclick = () => executeReviewDecision(btn.dataset.reportId, 'confirm');
  });
  document.querySelectorAll('.btn-reject-assoc').forEach(btn => {
    btn.onclick = () => executeReviewDecision(btn.dataset.reportId, 'reject');
  });
}

function renderReportEvidenceCard(r, parentIncidentId) {
  const isAnchor = (r.correlation_score == null);
  const isPending = (r.review_status === 'pending');

  let correlationSectionHtml = '';
  if (isAnchor) {
    correlationSectionHtml = `
      <div style="background:var(--bg-surface);border:1px solid var(--border-subtle);border-radius:6px;padding:1rem;height:100%;display:flex;flex-direction:column;justify-content:center;">
        <div class="d-flex align-items-center gap-2 mb-2">
          <span class="status-dot"></span>
          <strong style="color:var(--text-primary);font-size:0.8125rem;">Anchor Report (Boundary Origin)</strong>
        </div>
        <p style="font-size:0.75rem;color:var(--text-secondary);margin:0;">
          This initial submission established the baseline geographic coordinates (${Number(r.latitude).toFixed(4)}, ${Number(r.longitude).toFixed(4)}) and temporal window for this consolidated incident.
        </p>
        <span style="font-size:0.6875rem;color:var(--text-muted);font-style:italic;margin-top:0.5rem;display:block;">
          Component scores are honestly null; no synthetic or placeholder scores applied.
        </span>
      </div>
    `;
  } else {
    const scoreVal = Number(r.correlation_score || 0);
    const geoSim = Number(r.geographic_similarity || 0);
    const tempSim = Number(r.temporal_similarity || 0);
    const semSim = Number(r.semantic_similarity || 0);
    const distKm = Number(r.distance_km || 0).toFixed(2);
    const timeHours = Number(r.time_difference_hours || 0).toFixed(1);

    correlationSectionHtml = `
      <div style="background:var(--bg-surface);border:1px solid var(--border-subtle);border-radius:6px;padding:1rem;">
        <div class="d-flex justify-content-between align-items-center mb-2 pb-1 border-bottom" style="border-color:var(--border-subtle)!important;">
          <span style="font-size:0.6875rem;font-weight:700;text-transform:uppercase;color:var(--text-secondary);">Multi-Signal Correlation Breakdown</span>
          <span style="font-family:var(--font-mono);font-size:0.75rem;font-weight:700;color:${scoreVal >= 0.65 ? 'var(--accent-emerald)' : 'var(--accent-amber)'};">
            Score: ${scoreVal.toFixed(2)} / 1.00
          </span>
        </div>

        <div class="evidence-meter-container">
          ${renderScoreMeter('Geographic (0.40)', geoSim, `${distKm} km`)}
          ${renderScoreMeter('Temporal (0.30)', tempSim, `${timeHours} h`)}
          ${renderScoreMeter('Lexical (0.30)', semSim, 'Jaccard')}
        </div>

        <div style="margin-top:0.75rem;padding-top:0.5rem;border-top:1px dashed var(--border-subtle);font-size:0.75rem;color:var(--text-secondary);">
          <div style="margin-bottom:0.25rem;">
            Category Agreement: <strong style="color:${r.category_match ? 'var(--accent-mint)' : 'var(--accent-amber)'};">${r.category_match ? 'Match (Consistent)' : 'Conflict (Mismatched)'}</strong>
          </div>
          <div style="font-style:italic;color:var(--text-muted);font-size:0.6875rem;">
            Engine Rationale: "${escapeHtml(r.reason || '')}"
          </div>
        </div>
      </div>
    `;
  }

  let reviewActionsHtml = '';
  if (isPending) {
    reviewActionsHtml = `
      <div style="background:var(--accent-amber-subtle);border:1px solid var(--accent-amber-border);border-radius:6px;padding:0.75rem 1rem;margin-top:1rem;display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:0.75rem;">
        <div>
          <div style="font-weight:700;color:var(--accent-amber);font-size:0.8125rem;">
            ${icons.alert} Human Adjudication Required
          </div>
          <div style="font-size:0.75rem;color:#fef3c7;">
            Correlation evidence falls in the borderline review zone [0.50, 0.65) or has conflicting category tags.
          </div>
        </div>
        <div class="d-flex align-items-center gap-2">
          <button class="btn-enterprise btn-emerald btn-sm-enterprise btn-confirm-assoc" data-report-id="${escapeHtml(String(r.id))}">
            ${icons.check} Confirm Association
          </button>
          <button class="btn-enterprise btn-danger-outline btn-sm-enterprise btn-reject-assoc" data-report-id="${escapeHtml(String(r.id))}">
            ${icons.x} Reject (Separate Incident)
          </button>
        </div>
      </div>
    `;
  }

  return `
    <div class="card-enterprise">
      <div class="card-body-enterprise" style="padding:1.25rem;">
        <div style="display:grid;grid-template-columns:1fr 340px;gap:1.5rem;">
          <!-- Left: Original Report Content -->
          <div>
            <div class="d-flex align-items-center gap-2 mb-2">
              <span class="chip-coord" style="font-weight:700;">REPORT #${escapeHtml(String(r.id))}</span>
              ${decisionBadge(r.decision, r.review_status)}
              <span class="chip-coord">${icons.location} ${Number(r.latitude).toFixed(4)}, ${Number(r.longitude).toFixed(4)}</span>
            </div>

            <h3 style="font-size:1rem;font-weight:600;color:var(--text-primary);margin:0 0 0.5rem 0;">
              ${escapeHtml(r.title)}
            </h3>

            <p style="font-size:0.8125rem;color:var(--text-secondary);line-height:1.6;margin:0 0 0.75rem 0;background:var(--bg-canvas);padding:0.75rem;border-radius:6px;border:1px solid var(--border-subtle);">
              ${escapeHtml(r.description)}
            </p>

            <div class="d-flex flex-wrap align-items-center gap-3" style="font-size:0.75rem;color:var(--text-muted);">
              <span>${icons.clock} Reported: <strong style="color:var(--text-secondary);">${date(r.incident_time)}</strong></span>
              <span>Source: <strong style="color:var(--text-secondary);">${escapeHtml(r.source_name || 'Anonymous')}</strong></span>
            </div>
          </div>

          <!-- Right: Correlation Evidence Panel -->
          <div>
            ${correlationSectionHtml}
          </div>
        </div>

        <!-- Optional Review Actions Bar -->
        ${reviewActionsHtml}
      </div>
    </div>
  `;
}

async function executeReviewDecision(reportId, action) {
  const feedback = document.querySelector('#actionFeedbackSlot');
  if (feedback) {
    feedback.innerHTML = `<div class="alert-enterprise alert-info-enterprise">Executing ${action} adjudication on report #${escapeHtml(reportId)}…</div>`;
  }

  try {
    const res = await fetch(`/api/incidents/reviews/${encodeURIComponent(reportId)}/${action}`, {
      method: 'POST'
    });
    const result = await res.json();
    if (!res.ok) throw new Error(result.error || 'Review decision failed.');

    showActionFeedback(result.message || 'Adjudication executed successfully.', 'success');
    setTimeout(loadIncidentDetails, 800);
  } catch (err) {
    showActionFeedback(err.message, 'danger');
  }
}

function showActionFeedback(msg, type) {
  const slot = document.querySelector('#actionFeedbackSlot');
  if (!slot) return;
  const cls = type === 'success' ? 'alert-success-enterprise' : 'alert-danger-enterprise';
  slot.innerHTML = `
    <div class="alert-enterprise ${cls}">
      ${type === 'success' ? icons.check : icons.alert}
      <div style="flex:1;">${escapeHtml(msg)}</div>
    </div>
  `;
}

document.addEventListener('DOMContentLoaded', () => {
  initAppShell('incidents');
  loadIncidentDetails();

  const refreshBtn = document.querySelector('#refreshDetailsBtn');
  if (refreshBtn) {
    refreshBtn.onclick = () => {
      refreshBtn.disabled = true;
      loadIncidentDetails().finally(() => {
        setTimeout(() => refreshBtn.disabled = false, 500);
      });
    };
  }
});
