/**
 * Eco Incident Hub — Enterprise Report Intake & Live Correlation
 */

const form = document.querySelector('#intakeForm');
const submitBtn = document.querySelector('#submitReportBtn');
const resultSlot = document.querySelector('#submissionResultSlot');
const charCounter = document.querySelector('#charCounter');
const descInput = document.querySelector('#reportDescription');
const timeInput = document.querySelector('#reportTime');

function setCurrentTimestamp() {
  const now = new Date();
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
  timeInput.value = now.toISOString().slice(0, 16);
}

document.addEventListener('DOMContentLoaded', () => {
  initAppShell('report');
  setCurrentTimestamp();

  // Character counter
  if (descInput && charCounter) {
    descInput.addEventListener('input', () => {
      charCounter.textContent = `${descInput.value.length} / 4000`;
    });
  }

  // Set Current Time Button
  const nowBtn = document.querySelector('#nowTimeBtn');
  if (nowBtn) {
    nowBtn.onclick = setCurrentTimestamp;
  }

  // Demonstration Location Presets
  document.querySelectorAll('.preset-btn').forEach(btn => {
    btn.onclick = () => {
      document.querySelector('#reportLat').value = btn.dataset.lat;
      document.querySelector('#reportLon').value = btn.dataset.lon;
      const catSelect = document.querySelector('#reportCategory');
      if (catSelect && btn.dataset.cat) {
        catSelect.value = btn.dataset.cat;
      }
    };
  });

  // Clear Form
  const clearBtn = document.querySelector('#clearFormBtn');
  if (clearBtn) {
    clearBtn.onclick = () => {
      form.reset();
      setCurrentTimestamp();
      if (charCounter) charCounter.textContent = '0 / 4000';
      resultSlot.innerHTML = '';
    };
  }

  // Form Submit Handler
  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (!form.checkValidity()) {
      form.reportValidity();
      return;
    }

    submitBtn.disabled = true;
    submitBtn.innerHTML = `
      <span class="status-dot" style="margin-right:0.5rem;"></span>
      Evaluating Multi-Signal Correlation…
    `;
    resultSlot.innerHTML = '';

    const payload = Object.fromEntries(new FormData(form));
    payload.latitude = Number(payload.latitude);
    payload.longitude = Number(payload.longitude);
    payload.incident_time = new Date(payload.incident_time).toISOString();

    try {
      const res = await fetch('/api/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const body = await res.json();
      if (!res.ok) {
        const errorMsg = body.details?.map(d => d.msg).join('; ') || body.error || 'Submission failed.';
        throw new Error(errorMsg);
      }

      renderSubmissionResult(body.data);
      form.reset();
      setCurrentTimestamp();
      if (charCounter) charCounter.textContent = '0 / 4000';

      // Refresh sidebar review count
      fetchPendingCount();

      // Scroll to result
      resultSlot.scrollIntoView({ behavior: 'smooth', block: 'nearest' });

    } catch (err) {
      resultSlot.innerHTML = `
        <div class="alert-enterprise alert-danger-enterprise">
          ${icons.alert}
          <div style="flex:1;">
            <strong>Intake Validation Failure:</strong> ${escapeHtml(err.message)}
          </div>
        </div>
      `;
    } finally {
      submitBtn.disabled = false;
      submitBtn.innerHTML = `
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"></polyline></svg>
        Submit & Correlate Telemetry
      `;
    }
  });
});

function renderSubmissionResult(data) {
  const { report, consolidatedIncidentId, decision, reviewStatus, correlation, isDuplicate } = data;

  if (isDuplicate) {
    resultSlot.innerHTML = `
      <div class="alert-enterprise alert-info-enterprise">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>
        <div style="flex:1;">
          <strong style="font-size:0.875rem;">Duplicate Telemetry Detected (Idempotency Enforcement)</strong>
          <p style="margin:0.25rem 0 0.5rem 0;font-size:0.8125rem;">
            An identical report was previously ingested. The submission was idempotently mapped to existing Consolidated Incident 
            <a href="incident-details.html?id=${encodeURIComponent(consolidatedIncidentId)}" style="font-weight:700;color:#cffafe;text-decoration:underline;">
              #${escapeHtml(String(consolidatedIncidentId))}
            </a>.
          </p>
          <a href="incident-details.html?id=${encodeURIComponent(consolidatedIncidentId)}" class="btn-enterprise btn-secondary-enterprise btn-sm-enterprise">
            View Incident Details &rarr;
          </a>
        </div>
      </div>
    `;
    return;
  }

  if (decision === 'suggested_match') {
    const scoreVal = Number(correlation.score).toFixed(2);
    const geoSim = Number(correlation.geographicSimilarity).toFixed(2);
    const tempSim = Number(correlation.temporalSimilarity).toFixed(2);
    const semSim = Number(correlation.semanticSimilarity).toFixed(2);

    resultSlot.innerHTML = `
      <div class="card-enterprise" style="border-left:3px solid var(--accent-emerald);margin-bottom:1.5rem;">
        <div class="card-header-enterprise" style="background:var(--accent-emerald-subtle);">
          <div class="d-flex align-items-center gap-2">
            <span class="status-dot"></span>
            <strong style="color:var(--accent-mint);font-size:0.9375rem;">
              Automated Association: Correlated with Incident #${escapeHtml(String(consolidatedIncidentId))}
            </strong>
          </div>
          <span class="badge-pill badge-decision-match">High Confidence Match (&ge; 0.65)</span>
        </div>

        <div class="card-body-enterprise">
          <p style="font-size:0.8125rem;color:var(--text-secondary);margin:0 0 1rem 0;">
            Report #${escapeHtml(String(report.id))} ("${escapeHtml(report.title)}") was correlated with Consolidated Incident #${escapeHtml(String(consolidatedIncidentId))} with a combined score of <strong style="color:var(--text-primary);font-family:var(--font-mono);">${scoreVal} / 1.00</strong>.
          </p>

          <div style="display:grid;grid-template-columns:1fr 1fr;gap:1.5rem;align-items:center;">
            <div class="evidence-meter-container">
              ${renderScoreMeter('Combined Score (C)', correlation.score, `${(correlation.score * 100).toFixed(0)}%`)}
              ${renderScoreMeter('Geographic (G)', correlation.geographicSimilarity, `${correlation.distanceKm.toFixed(2)} km`)}
              ${renderScoreMeter('Temporal (T)', correlation.temporalSimilarity, `${correlation.timeHours.toFixed(1)} h`)}
              ${renderScoreMeter('Lexical (S)', correlation.semanticSimilarity, 'Jaccard')}
            </div>

            <div style="background:var(--bg-canvas);border:1px solid var(--border-subtle);border-radius:6px;padding:1rem;">
              <div style="font-size:0.6875rem;font-weight:700;text-transform:uppercase;color:var(--text-muted);margin-bottom:0.25rem;">
                Engine Explanation
              </div>
              <div style="font-size:0.75rem;color:var(--text-secondary);line-height:1.5;font-style:italic;">
                "${escapeHtml(correlation.reason)}"
              </div>
              <div class="mt-3">
                <a href="incident-details.html?id=${encodeURIComponent(consolidatedIncidentId)}" class="btn-enterprise btn-emerald btn-sm-enterprise">
                  Inspect Incident Workspace &rarr;
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
    return;
  }

  if (decision === 'needs_review') {
    resultSlot.innerHTML = `
      <div class="card-enterprise" style="border-left:3px solid var(--accent-amber);margin-bottom:1.5rem;">
        <div class="card-header-enterprise" style="background:var(--accent-amber-subtle);">
          <div class="d-flex align-items-center gap-2">
            <span class="status-dot" style="background:#f59e0b;box-shadow:0 0 8px rgba(245,158,11,0.6)"></span>
            <strong style="color:var(--accent-amber);font-size:0.9375rem;">
              Flagged for Human Verification (Pending Review)
            </strong>
          </div>
          <span class="badge-pill badge-decision-review">Uncertain Association</span>
        </div>

        <div class="card-body-enterprise">
          <p style="font-size:0.8125rem;color:var(--text-secondary);margin:0 0 1rem 0;">
            Report #${escapeHtml(String(report.id))} was provisionally mapped to Incident #${escapeHtml(String(consolidatedIncidentId))}, but evidence is borderline (Score: <strong style="font-family:var(--font-mono);">${correlation.score.toFixed(2)}</strong>) or category tags conflict.
          </p>

          <div style="background:var(--bg-canvas);border:1px solid var(--border-subtle);border-radius:6px;padding:0.875rem;font-size:0.75rem;color:var(--text-secondary);margin-bottom:1rem;">
            <strong>Engine Rationale:</strong> "${escapeHtml(correlation.reason)}"
          </div>

          <div class="d-flex align-items-center gap-2">
            <a href="reviews.html" class="btn-enterprise btn-amber btn-sm-enterprise">
              Open Human Review Queue &rarr;
            </a>
            <a href="incident-details.html?id=${encodeURIComponent(consolidatedIncidentId)}" class="btn-enterprise btn-secondary-enterprise btn-sm-enterprise">
              View Incident Details
            </a>
          </div>
        </div>
      </div>
    `;
    return;
  }

  // Otherwise: no_match -> New Independent Incident Created
  resultSlot.innerHTML = `
    <div class="card-enterprise" style="border-left:3px solid var(--border-strong);margin-bottom:1.5rem;">
      <div class="card-header-enterprise">
        <div class="d-flex align-items-center gap-2">
          <span class="status-dot" style="background:#94a3b8;box-shadow:none;"></span>
          <strong style="color:var(--text-primary);font-size:0.9375rem;">
            New Independent Incident Created (#${escapeHtml(String(consolidatedIncidentId))})
          </strong>
        </div>
        <span class="badge-pill badge-decision-anchor">Anchor Report</span>
      </div>

      <div class="card-body-enterprise">
        <p style="font-size:0.8125rem;color:var(--text-secondary);margin:0 0 1rem 0;">
          No existing incident reports were found within the spatial eligibility radius (10 km) or temporal window (48 hours). A new consolidated incident boundary was created with Report #${escapeHtml(String(report.id))} as its initial anchor.
        </p>

        <div style="background:var(--bg-canvas);border:1px solid var(--border-subtle);border-radius:6px;padding:0.875rem;font-size:0.75rem;color:var(--text-secondary);margin-bottom:1rem;">
          <strong>Engine Rationale:</strong> "${escapeHtml(correlation.reason)}"
        </div>

        <a href="incident-details.html?id=${encodeURIComponent(consolidatedIncidentId)}" class="btn-enterprise btn-secondary-enterprise btn-sm-enterprise">
          View New Incident Workspace &rarr;
        </a>
      </div>
    </div>
  `;
}
