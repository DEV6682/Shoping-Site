/* ----------------------------- dashboard ----------------------------- */

initAdminChrome('dashboard');

async function loadStats() {
  try {
    const s = await api('/stats');
    document.getElementById('s-products').textContent = s.products;
    document.getElementById('s-orders').textContent = s.orders;
    document.getElementById('s-revenue').textContent = money(s.revenue);
    document.getElementById('s-low').textContent = s.lowStock;
    document.getElementById('s-out').textContent = s.outOfStock;
  } catch (err) {
    toast(err.message, 'error');
  }
}

async function loadRecentOrders() {
  const tbody = document.getElementById('recent-orders');
  try {
    const { orders } = await api('/orders');
    if (orders.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6" class="muted">No orders yet.</td></tr>';
      return;
    }
    tbody.innerHTML = orders
      .slice(0, 8)
      .map(
        (o) => `
        <tr>
          <td><strong>${esc(o.number)}</strong></td>
          <td>${esc(o.customer.name)}<br /><span class="muted">${esc(o.customer.email)}</span></td>
          <td>${o.items.reduce((s, i) => s + i.qty, 0)}</td>
          <td><strong>${money(o.total)}</strong></td>
          <td>${statusBadge(o.status)}</td>
          <td class="muted">${fmtDate(o.createdAt)}</td>
        </tr>`
      )
      .join('');
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="6" class="muted">${esc(err.message)}</td></tr>`;
  }
}

loadStats();
loadRecentOrders();