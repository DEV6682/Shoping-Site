/* ---------------- shared admin behaviour + auth guard ---------------- */

function requireAdmin() {
  const token = localStorage.getItem('token');
  if (!token) {
    location.href = '/admin/login.html';
    return null;
  }
  return token;
}

function currentUser() {
  try {
    return JSON.parse(localStorage.getItem('user') || '{}');
  } catch {
    return {};
  }
}

function logout() {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
  location.href = '/admin/login.html';
}

function initAdminChrome(activeKey) {
  const token = requireAdmin();
  if (!token) return;

  const me = currentUser();
  const nameEl = document.getElementById('me-name');
  if (nameEl) nameEl.textContent = me.username || 'admin';

  document.querySelectorAll('[data-nav]').forEach((a) => {
    if (a.dataset.nav === activeKey) a.classList.add('active');
    else a.classList.remove('active');
  });

  const logoutBtn = document.getElementById('logout');
  if (logoutBtn) logoutBtn.onclick = logout;

  api('/auth/me').catch(() => logout());
}

function statusBadge(status) {
  const labels = {
    pending: 'Pending',
    paid: 'Paid',
    shipped: 'Shipped',
    delivered: 'Delivered',
    cancelled: 'Cancelled',
  };
  return `<span class="badge-status ${esc(status)}">${esc(labels[status] || status)}</span>`;
}

function fmtDate(iso) {
  try {
    return new Date(iso).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}