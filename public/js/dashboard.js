/**
 * Eco Incident Hub — Enterprise Intelligence Dashboard
 */

let categoryChartInstance = null;
let statusChartInstance = null;

async function loadDashboard() {
  const timeEl = document.querySelector('#liveTimestamp');
  if (timeEl) {
    timeEl.textContent = new Date().toUTCString().replace('GMT', 'UTC');
  }

  try {
    const [summaryRes, categoriesRes, trendsRes] = await Promise.all([
      fetch('/api/dashboard/summary').then(r => r.json()),
      fetch('/api/dashboard/categories').then(r => r.json()),
      fetch('/api/dashboard/trends').then(r => r.json())
    ]);

    const summary = summaryRes.data || {};
    const categories = categoriesRes.data || [];
    const trends = trendsRes.data || {};

    // 1. Populate KPI Cards
    document.querySelector('#kpiReports').textContent = summary.total_reports != null ? summary.total_reports : '0';
    document.querySelector('#kpiIncidents').textContent = summary.total_incidents != null ? summary.total_incidents : '0';
    document.querySelector('#kpiGrouped').textContent = summary.grouped_reports != null ? summary.grouped_reports : '0';
    
    const pendingCount = Number(summary.pending_reviews || 0);
    const kpiReviews = document.querySelector('#kpiReviews');
    kpiReviews.textContent = pendingCount;

    // Review Alert Callout Banner
    const alertBanner = document.querySelector('#reviewAlertBanner');
    if (alertBanner) {
      if (pendingCount > 0) {
        document.querySelector('#pendingCountText').textContent = pendingCount;
        alertBanner.style.display = 'flex';
      } else {
        alertBanner.style.display = 'none';
      }
    }

    // 2. Render Categories Bar Chart (Palantir/Enterprise Theme)
    renderCategoriesChart(categories);

    // 3. Render Status Doughnut Chart
    renderStatusChart(trends.statuses || []);

    // 4. Render Operational Feed: Recent Consolidated Incidents
    renderRecentIncidents(summary.recentIncidents || []);

    // 5. Render Operational Feed: Recent Submissions
    renderRecentReports(summary.recentReports || []);

  } catch (err) {
    console.error('Failed to load dashboard telemetry:', err);
    const container = document.querySelector('.page-container');
    if (container) {
      const errAlert = document.createElement('div');
      errAlert.className = 'alert-enterprise alert-danger-enterprise';
      errAlert.innerHTML = `<strong>Telemetry Connection Error:</strong> Unable to connect to PostgreSQL backend. Ensure database is active.`;
      container.prepend(errAlert);
    }
  }
}

function renderCategoriesChart(data) {
  const canvas = document.querySelector('#categoriesChart');
  if (!canvas) return;

  if (categoryChartInstance) {
    categoryChartInstance.destroy();
  }

  const labels = data.map(item => categoryLabel(item.category));
  const counts = data.map(item => Number(item.count));

  const isLight = document.documentElement.getAttribute('data-theme') === 'light';
  const tickColor = isLight ? '#475569' : '#64748b';
  const gridColor = isLight ? 'rgba(0, 0, 0, 0.06)' : 'rgba(255, 255, 255, 0.05)';
  const tooltipBg = isLight ? '#ffffff' : '#151e27';
  const tooltipTitle = isLight ? '#0f172a' : '#f1f5f9';
  const tooltipBody = isLight ? '#475569' : '#94a3b8';
  const tooltipBorder = isLight ? '#cbd5e1' : '#2a3848';

  categoryChartInstance = new Chart(canvas, {
    type: 'bar',
    data: {
      labels,
      datasets: [{
        label: 'Consolidated Incidents',
        data: counts,
        backgroundColor: '#10b981',
        hoverBackgroundColor: '#34d399',
        borderRadius: 4,
        maxBarThickness: 36
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: tooltipBg,
          titleColor: tooltipTitle,
          bodyColor: tooltipBody,
          borderColor: tooltipBorder,
          borderWidth: 1,
          padding: 10,
          displayColors: false,
          callbacks: {
            label: context => ` ${context.raw} Consolidated Incident(s)`
          }
        }
      },
      scales: {
        x: {
          grid: { display: false },
          ticks: { color: tickColor, font: { family: 'Inter', size: 11 } }
        },
        y: {
          beginAtZero: true,
          grid: { color: gridColor },
          ticks: { precision: 0, color: tickColor, font: { family: 'Inter', size: 11 } }
        }
      }
    }
  });
}

function renderStatusChart(statuses) {
  const canvas = document.querySelector('#statusesChart');
  if (!canvas) return;

  if (statusChartInstance) {
    statusChartInstance.destroy();
  }

  const isLight = document.documentElement.getAttribute('data-theme') === 'light';
  const doughnutBorder = isLight ? '#ffffff' : '#151e27';
  const legendColor = isLight ? '#334155' : '#94a3b8';
  const tooltipBg = isLight ? '#ffffff' : '#151e27';
  const tooltipTitle = isLight ? '#0f172a' : '#f1f5f9';
  const tooltipBody = isLight ? '#475569' : '#94a3b8';
  const tooltipBorder = isLight ? '#cbd5e1' : '#2a3848';

  const colorMap = {
    'Open': '#10b981',
    'Under Review': '#f59e0b',
    'Resolved': '#6366f1'
  };

  const labels = statuses.map(s => s.status);
  const counts = statuses.map(s => Number(s.count));
  const colors = labels.map(s => colorMap[s] || '#64748b');

  statusChartInstance = new Chart(canvas, {
    type: 'doughnut',
    data: {
      labels,
      datasets: [{
        data: counts,
        backgroundColor: colors,
        borderColor: doughnutBorder,
        borderWidth: 2,
        hoverOffset: 4
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '70%',
      plugins: {
        legend: {
          position: 'right',
          labels: {
            color: legendColor,
            font: { family: 'Inter', size: 12 },
            padding: 16,
            usePointStyle: true,
            pointStyle: 'circle'
          }
        },
        tooltip: {
          backgroundColor: tooltipBg,
          titleColor: tooltipTitle,
          bodyColor: tooltipBody,
          borderColor: tooltipBorder,
          borderWidth: 1,
          padding: 10
        }
      }
    }
  });
}

function renderRecentIncidents(incidents) {
  const container = document.querySelector('#recentIncidentsList');
  if (!container) return;

  if (!incidents.length) {
    container.innerHTML = `<div class="empty-state-enterprise">No consolidated incidents recorded yet.</div>`;
    return;
  }

  container.innerHTML = `
    <table class="table-enterprise mb-0">
      <thead>
        <tr>
          <th>Incident Title</th>
          <th>Category</th>
          <th>Reports</th>
          <th>Status</th>
          <th style="text-align:right;">Action</th>
        </tr>
      </thead>
      <tbody>
        ${incidents.map(inc => `
          <tr>
            <td>
              <a href="incident-details.html?id=${encodeURIComponent(inc.id)}" style="font-weight:600;color:var(--text-primary);display:block;margin-bottom:0.15rem;">
                ${escapeHtml(inc.title)}
              </a>
              <span style="font-size:0.6875rem;color:var(--text-muted);font-family:var(--font-mono);">
                #${escapeHtml(String(inc.id))} · Updated ${date(inc.last_reported_at)}
              </span>
            </td>
            <td>${categoryBadge(inc.category)}</td>
            <td>
              <span class="chip-coord" style="color:var(--text-secondary);font-weight:600;">
                ${escapeHtml(String(inc.report_count))} report(s)
              </span>
            </td>
            <td>${statusBadge(inc.status)}</td>
            <td style="text-align:right;">
              <a href="incident-details.html?id=${encodeURIComponent(inc.id)}" class="btn-enterprise btn-secondary-enterprise btn-sm-enterprise">
                Inspect &rarr;
              </a>
            </td>
          </tr>
        `).join('')}
      </tbody>
    </table>
  `;
}

function renderRecentReports(reports) {
  const container = document.querySelector('#recentReportsList');
  if (!container) return;

  if (!reports.length) {
    container.innerHTML = `<div class="empty-state-enterprise">No original reports submitted yet.</div>`;
    return;
  }

  container.innerHTML = `
    <table class="table-enterprise mb-0">
      <thead>
        <tr>
          <th>Report</th>
          <th>Category</th>
          <th>Decision</th>
          <th>Time</th>
        </tr>
      </thead>
      <tbody>
        ${reports.map(rep => `
          <tr>
            <td>
              <strong style="display:block;font-size:0.8125rem;color:var(--text-primary);margin-bottom:0.15rem;">
                ${escapeHtml(rep.title)}
              </strong>
              <span style="font-family:var(--font-mono);font-size:0.6875rem;color:var(--text-muted);">
                Report #${escapeHtml(String(rep.id))}
              </span>
            </td>
            <td>${categoryBadge(rep.category)}</td>
            <td>${decisionBadge(rep.decision, rep.review_status)}</td>
            <td>
              <span style="font-size:0.75rem;color:var(--text-muted);white-space:nowrap;">
                ${timeAgo(rep.incident_time)}
              </span>
            </td>
          </tr>
        `).join('')}
      </tbody>
    </table>
  `;
}

// Initialize on DOM load
document.addEventListener('DOMContentLoaded', () => {
  initAppShell('overview');
  loadDashboard();

  const refreshBtn = document.querySelector('#refreshBtn');
  if (refreshBtn) {
    refreshBtn.onclick = () => {
      refreshBtn.disabled = true;
      loadDashboard().finally(() => {
        setTimeout(() => refreshBtn.disabled = false, 500);
      });
    };
  }
});

// Re-render chart components when theme switches
window.addEventListener('themechanged', () => {
  loadDashboard();
});
