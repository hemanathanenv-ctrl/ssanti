/**
 * Eco Incident Hub — Enterprise Intelligence Platform Common Utilities
 */

function escapeHtml(str) {
  if (str == null) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

const icons = {
  overview: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7"></rect><rect x="14" y="3" width="7" height="7"></rect><rect x="14" y="14" width="7" height="7"></rect><rect x="3" y="14" width="7" height="7"></rect></svg>`,
  incidents: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path></svg>`,
  report: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="12" y1="18" x2="12" y2="12"></line><line x1="9" y1="15" x2="15" y2="15"></line></svg>`,
  review: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 14 14"></polyline></svg>`,
  search: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>`,
  filter: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"></polygon></svg>`,
  refresh: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 4 23 10 17 10"></polyline><polyline points="1 20 1 14 7 14"></polyline><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"></path></svg>`,
  check: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>`,
  x: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>`,
  clock: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>`,
  location: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg>`,
  menu: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="3" y1="12" x2="21" y2="12"></line><line x1="3" y1="6" x2="21" y2="6"></line><line x1="3" y1="18" x2="21" y2="18"></line></svg>`,
  external: `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path><polyline points="15 3 21 3 21 9"></polyline><line x1="10" y1="14" x2="21" y2="3"></line></svg>`,
  alert: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>`,
  sun: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="5"></circle><line x1="12" y1="1" x2="12" y2="3"></line><line x1="12" y1="21" x2="12" y2="23"></line><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line><line x1="1" y1="12" x2="3" y2="12"></line><line x1="21" y1="12" x2="23" y2="12"></line><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line></svg>`,
  moon: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path></svg>`
};

const categoryLabels = {
  'pollution': 'Pollution',
  'illegal dumping': 'Illegal Dumping',
  'forest fire': 'Forest Fire',
  'water contamination': 'Water Contamination',
  'wildlife incident': 'Wildlife Incident',
  'other': 'Other'
};

function categoryLabel(c) {
  return categoryLabels[c] || c || 'Unclassified';
}

function categoryBadge(c) {
  let chipClass = 'chip-category-pollution';
  if (c === 'water contamination') chipClass = 'chip-category-water';
  else if (c === 'forest fire') chipClass = 'chip-category-fire';
  else if (c === 'illegal dumping') chipClass = 'chip-category-dumping';
  else if (c === 'wildlife incident') chipClass = 'chip-category-wildlife';

  return `<span class="chip-category ${chipClass}">${escapeHtml(categoryLabel(c))}</span>`;
}

function statusBadge(s) {
  if (s === 'Open') {
    return `<span class="badge-pill badge-status-open"><span class="status-dot"></span>Open</span>`;
  }
  if (s === 'Under Review') {
    return `<span class="badge-pill badge-status-review"><span class="status-dot" style="background:#f59e0b;box-shadow:0 0 8px rgba(245,158,11,0.6)"></span>Under Review</span>`;
  }
  if (s === 'Resolved') {
    return `<span class="badge-pill badge-status-resolved"><span class="status-dot" style="background:#818cf8;box-shadow:0 0 8px rgba(129,140,248,0.6)"></span>Resolved</span>`;
  }
  return `<span class="badge-pill badge-decision-anchor">${escapeHtml(s || 'Unknown')}</span>`;
}

function decisionBadge(decision, reviewStatus) {
  if (reviewStatus === 'pending' || decision === 'needs_review') {
    return `<span class="badge-pill badge-decision-review">${icons.alert} Needs Review</span>`;
  }
  if (reviewStatus === 'confirmed' || decision === 'confirmed') {
    return `<span class="badge-pill badge-decision-match">${icons.check} Confirmed Match</span>`;
  }
  if (reviewStatus === 'rejected' || decision === 'rejected') {
    return `<span class="badge-pill badge-decision-rejected">${icons.x} Separated</span>`;
  }
  if (decision === 'suggested_match') {
    return `<span class="badge-pill badge-decision-match">${icons.check} Suggested Match</span>`;
  }
  if (decision === 'no_match') {
    return `<span class="badge-pill badge-decision-anchor">Anchor Report</span>`;
  }
  return `<span class="badge-pill badge-decision-anchor">${escapeHtml(decision || 'Anchor')}</span>`;
}

function formatScore(score) {
  if (score == null) return `<span class="text-muted" style="font-family:var(--font-mono);font-size:0.75rem">— Anchor</span>`;
  const num = Number(score);
  if (!Number.isFinite(num)) return `—`;
  const pct = (num * 100).toFixed(0);
  const color = num >= 0.65 ? 'var(--accent-emerald)' : num >= 0.50 ? 'var(--accent-amber)' : 'var(--text-muted)';
  return `<span style="font-family:var(--font-mono);font-weight:600;color:${color}">${num.toFixed(2)} <small class="text-muted">(${pct}%)</small></span>`;
}

function renderScoreMeter(label, value, extraText, isPercentage = true) {
  const num = Number(value || 0);
  const pct = Math.min(100, Math.max(0, num * 100));
  const fillClass = num >= 0.65 ? '' : num >= 0.50 ? 'fill-amber' : 'fill-slate';

  return `
    <div class="evidence-meter-row">
      <span class="evidence-meter-label">${label}</span>
      <div class="evidence-meter-bar">
        <div class="evidence-meter-fill ${fillClass}" style="width: ${pct}%"></div>
      </div>
      <span class="evidence-meter-val">${num.toFixed(2)}${extraText ? ` <small class="text-muted">${extraText}</small>` : ''}</span>
    </div>
  `;
}

function date(v) {
  if (!v) return '—';
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

function timeAgo(v) {
  if (!v) return '';
  const diffMs = Date.now() - new Date(v).getTime();
  const diffHrs = Math.floor(diffMs / 3600000);
  if (diffHrs < 1) return 'Just now';
  if (diffHrs < 24) return `${diffHrs}h ago`;
  const diffDays = Math.floor(diffHrs / 24);
  return `${diffDays}d ago`;
}

/**
 * Dark/Light Mode Theme Management
 */
function getTheme() {
  return localStorage.getItem('eco_theme') === 'light' ? 'light' : 'dark';
}

function setTheme(theme) {
  const finalTheme = theme === 'light' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', finalTheme);
  try {
    localStorage.setItem('eco_theme', finalTheme);
  } catch (e) {}
  updateThemeToggleButtons(finalTheme);
  window.dispatchEvent(new CustomEvent('themechanged', { detail: { theme: finalTheme } }));
}

function toggleTheme() {
  const current = getTheme();
  setTheme(current === 'light' ? 'dark' : 'light');
}

function updateThemeToggleButtons(theme) {
  const isDark = theme === 'dark';
  document.querySelectorAll('.theme-toggle-btn').forEach(btn => {
    btn.setAttribute('title', isDark ? 'Switch to light mode' : 'Switch to dark mode');
    btn.setAttribute('aria-label', isDark ? 'Switch to light mode' : 'Switch to dark mode');
    const iconEl = btn.querySelector('.theme-icon-slot');
    if (iconEl) iconEl.innerHTML = isDark ? icons.sun : icons.moon;
    const labelEl = btn.querySelector('.theme-label-slot');
    if (labelEl) labelEl.textContent = isDark ? 'Light' : 'Dark';
    const sublabelEl = btn.querySelector('.theme-sublabel-slot');
    if (sublabelEl) sublabelEl.textContent = isDark ? 'Dark Mode' : 'Light Mode';
  });
}

// Immediate theme bootstrap
(function initTheme() {
  const saved = getTheme();
  document.documentElement.setAttribute('data-theme', saved);
})();

/**
 * Initializes the unified Enterprise application shell (Sidebar + Header + Breadcrumb)
 */
function initAppShell(activeKey) {
  const currentTheme = getTheme();
  const isDark = currentTheme === 'dark';

  const sidebar = document.querySelector('#appSidebar');
  if (sidebar) {
    sidebar.innerHTML = `
      <div class="sidebar-header">
        <a href="index.html" class="brand-link">
          <div class="brand-logo-icon">🌿</div>
          <div class="brand-text">
            <div>Eco Incident Hub</div>
            <div style="font-size:0.625rem;color:var(--text-muted);font-weight:400;letter-spacing:0.04em;">INTELLIGENCE CONSOLE</div>
          </div>
        </a>
      </div>

      <nav class="sidebar-nav">
        <div class="nav-section-title">Operations</div>
        <a href="index.html" class="nav-item-link ${activeKey === 'overview' ? 'active' : ''}">
          <span class="nav-icon">${icons.overview}</span>
          <span class="nav-label">Overview</span>
        </a>
        <a href="incidents.html" class="nav-item-link ${activeKey === 'incidents' ? 'active' : ''}">
          <span class="nav-icon">${icons.incidents}</span>
          <span class="nav-label">All Incidents</span>
        </a>
        <a href="reports.html" class="nav-item-link ${activeKey === 'report' ? 'active' : ''}">
          <span class="nav-icon">${icons.report}</span>
          <span class="nav-label">Submit Report</span>
        </a>

        <div class="nav-section-title">Human Verification</div>
        <a href="reviews.html" class="nav-item-link ${activeKey === 'reviews' ? 'active' : ''}">
          <span class="nav-icon">${icons.review}</span>
          <span class="nav-label">Review Queue</span>
          <span id="sidebarReviewBadge" class="nav-badge" style="display:none;">0</span>
        </a>
      </nav>

      <div class="sidebar-footer">
        <div class="sys-status-indicator">
          <div class="status-dot"></div>
          <span>System Operational</span>
        </div>
        <div style="font-size:0.6875rem;color:var(--text-muted);font-family:var(--font-mono);margin-bottom:0.75rem;">
          Engine: Geo-Temp-Semantic v1.0
        </div>
        <button type="button" class="btn-enterprise btn-secondary-enterprise btn-sm-enterprise theme-toggle-btn" style="width:100%;justify-content:center;gap:0.5rem;" onclick="toggleTheme()" title="${isDark ? 'Switch to light mode' : 'Switch to dark mode'}">
          <span class="theme-icon-slot" style="display:flex;align-items:center;">${isDark ? icons.sun : icons.moon}</span>
          <span>Theme: <strong class="theme-sublabel-slot">${isDark ? 'Dark Mode' : 'Light Mode'}</strong></span>
        </button>
      </div>
    `;
  }

  // Inject theme switch button into .header-right if not present
  const headerRight = document.querySelector('.header-right');
  if (headerRight && !document.querySelector('#themeToggleBtn')) {
    const themeBtn = document.createElement('button');
    themeBtn.id = 'themeToggleBtn';
    themeBtn.type = 'button';
    themeBtn.className = 'btn-enterprise btn-secondary-enterprise theme-toggle-btn';
    themeBtn.setAttribute('title', isDark ? 'Switch to light mode' : 'Switch to dark mode');
    themeBtn.setAttribute('aria-label', isDark ? 'Switch to light mode' : 'Switch to dark mode');
    themeBtn.innerHTML = `
      <span class="theme-icon-slot" style="display:flex;align-items:center;">${isDark ? icons.sun : icons.moon}</span>
      <span class="theme-label-slot" style="font-size:0.75rem;font-weight:600;">${isDark ? 'Light' : 'Dark'}</span>
    `;
    themeBtn.onclick = toggleTheme;
    headerRight.appendChild(themeBtn);
  }

  // Mobile menu button toggle
  const mobileBtn = document.querySelector('#mobileMenuBtn');
  if (mobileBtn && sidebar) {
    mobileBtn.onclick = () => sidebar.classList.toggle('mobile-open');
  }

  // Update Review Queue badge dynamically from backend
  fetchPendingCount();
}

async function fetchPendingCount() {
  try {
    const res = await fetch('/api/incidents/reviews/pending');
    if (!res.ok) return;
    const { data } = await res.json();
    const count = data ? data.length : 0;
    const badge = document.querySelector('#sidebarReviewBadge');
    if (badge) {
      if (count > 0) {
        badge.textContent = count;
        badge.style.display = 'inline-block';
      } else {
        badge.style.display = 'none';
      }
    }
  } catch (e) {
    // Silent fail for polling
  }
}
