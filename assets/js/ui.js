// assets/js/ui.js
window.App = window.App || {};

App.UI = {
  _esc: (str = '') =>
    String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/'/g, '&#39;')
      .replace(/"/g, '&quot;'),

  _fmt: (dtStr) => {
    if (!dtStr) return 'N/A';
    const d = new Date(dtStr);
    return isNaN(d) ? dtStr : d.toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
  },

  _skeleton: () => Array(3).fill(`
    <div class="card food-card" style="opacity:.45;pointer-events:none;">
      <div class="food-tag" style="background:#e2e8f0;color:transparent;width:90px;">…</div>
      <h3 style="background:#e2e8f0;color:transparent;border-radius:6px;width:65%;margin-bottom:1rem;">…</h3>
      <div class="food-details">
        <p style="background:#f1f5f9;color:transparent;border-radius:4px;">…</p>
        <p style="background:#f1f5f9;color:transparent;border-radius:4px;width:80%;">…</p>
        <p style="background:#f1f5f9;color:transparent;border-radius:4px;width:70%;">…</p>
      </div>
    </div>
  `).join(''),

  showToast: (message, type = 'success') => {
    let container = document.getElementById('toastContainer');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toastContainer';
      container.className = 'toast-container';
      document.body.appendChild(container);
    }
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    const icon = type === 'success' 
      ? `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>`
      : `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>`;
    toast.innerHTML = `${icon} <span>${App.UI._esc(message)}</span>`;
    container.appendChild(toast);
    setTimeout(() => {
      if (toast.parentElement) toast.parentElement.removeChild(toast);
    }, 4000);
  },

  _sanitize: (str = '') => App.UI._esc(str.trim()),

  showProfile: () => {
    const user = App.Auth?.getUser();
    if (!user) return;
    
    // Create modal overlay
    const overlay = document.createElement('div');
    overlay.style.position = 'fixed';
    overlay.style.top = '0';
    overlay.style.left = '0';
    overlay.style.width = '100vw';
    overlay.style.height = '100vh';
    overlay.style.backgroundColor = 'rgba(0,0,0,0.5)';
    overlay.style.display = 'flex';
    overlay.style.alignItems = 'center';
    overlay.style.justifyContent = 'center';
    overlay.style.zIndex = '9999';
    overlay.onclick = (e) => {
      if (e.target === overlay) document.body.removeChild(overlay);
    };

    // Create modal content
    const modal = document.createElement('div');
    modal.className = 'card';
    modal.style.width = '90%';
    modal.style.maxWidth = '400px';
    modal.style.padding = '2rem';
    modal.style.position = 'relative';

    const closeBtn = document.createElement('button');
    closeBtn.innerHTML = '&times;';
    closeBtn.style.position = 'absolute';
    closeBtn.style.top = '10px';
    closeBtn.style.right = '15px';
    closeBtn.style.background = 'none';
    closeBtn.style.border = 'none';
    closeBtn.style.fontSize = '1.5rem';
    closeBtn.style.cursor = 'pointer';
    closeBtn.onclick = () => document.body.removeChild(overlay);
    
    modal.innerHTML = `
      <h2 style="margin-bottom: 1.5rem; color: var(--text-primary); border-bottom: 2px solid var(--accent-primary); display: inline-block; padding-bottom: 0.5rem;">User Profile</h2>
      <div style="display: flex; flex-direction: column; gap: 1rem;">
        <div>
          <span style="font-size: 0.85rem; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.5px; font-weight: 600;">Name</span>
          <p style="font-weight: 500; font-size: 1.1rem; margin-top: 0.2rem;">${App.UI._esc(user.name)}</p>
        </div>
        <div>
          <span style="font-size: 0.85rem; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.5px; font-weight: 600;">Email</span>
          <p style="font-weight: 500; font-size: 1.1rem; margin-top: 0.2rem;">${App.UI._esc(user.email)}</p>
        </div>
        <div>
          <span style="font-size: 0.85rem; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.5px; font-weight: 600;">Role</span>
          <p style="font-weight: 500; font-size: 1.1rem; margin-top: 0.2rem; text-transform: capitalize;">${App.UI._esc(user.role)}</p>
        </div>
        ${user.org ? `
        <div>
          <span style="font-size: 0.85rem; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.5px; font-weight: 600;">Organization</span>
          <p style="font-weight: 500; font-size: 1.1rem; margin-top: 0.2rem;">${App.UI._esc(user.org)}</p>
        </div>` : ''}
      </div>
    `;

    modal.appendChild(closeBtn);
    overlay.appendChild(modal);
    document.body.appendChild(overlay);
  }
};

// ── Mobile Menu Logic ───────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  const toggleBtn = document.querySelector('.mobile-menu-toggle');
  const navLinks = document.querySelector('.nav-links');
  
  if (toggleBtn && navLinks) {
    toggleBtn.addEventListener('click', () => {
      navLinks.classList.toggle('active');
    });
  }
});
