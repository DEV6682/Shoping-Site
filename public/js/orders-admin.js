/* --------------------------- admin orders --------------------------- */

initAdminChrome('orders');

const tbody = document.getElementById('order-rows');
const filterEl = document.getElementById('status-filter');
let orders = [];

async function loadOrders() {
  try {
    const data = await api('/orders');
    orders = data.orders;
    render();
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="6" class="muted">${esc(err.message)}</td></tr>`;
  }
}

function render() {
  const filter = filterEl.value;
  const list = filter === 'all' ? orders : orders.filter((o) => o.status === filter);

  if (list.length === 0) {
    tbody.innerHTML = '<tr><td colspan="6" class="muted">No orders to show.</td></tr>';
    return;
  }

  tbody.innerHTML = list
    .map((o) => {
      const qty = o.items.reduce((s, i) => s + i.qty, 0);
      const statusOptions = ['pending', 'paid', 'shipped', 'delivered', 'cancelled']
        .map(
          (s) =>
            `<option value="${s}" ${s === o.status ? 'selected' : ''}>${s[0].toUpperCase() + s.slice(1)}</option>`
        )
        .join('');
      return `
      <tr>
        <td><strong>${esc(o.number)}</strong></td>
        <td>${esc(o.customer.name)}<br /><span class="muted">${esc(o.customer.email)}</span></td>
        <td>${qty} item${qty === 1 ? '' : 's'}</td>
        <td><strong>${money(o.total)}</strong></td>
        <td>
          <select data-status="${esc(o.id)}" class="status-select" style="width:auto;min-width:120px;padding:.35rem .5rem;font-size:.82rem">
            ${statusOptions}
          </select>
        </td>
        <td class="muted">${fmtDate(o.createdAt)}</td>
      </tr>`;
    })
    .join('');
}

tbody.addEventListener('change', async (e) => {
  const sel = e.target.closest('[data-status]');
  if (!sel) return;
  try {
    await api('/orders/' + sel.dataset.status, {
      method: 'PATCH',
      json: { status: sel.value },
    });
    const o = orders.find((x) => x.id === sel.dataset.status);
    if (o) o.status = sel.value;
    toast('Order status updated', 'success');
    if (filterEl.value !== 'all') render();
  } catch (err) {
    toast(err.message, 'error');
    loadOrders();
  }
});

filterEl.addEventListener('change', render);

loadOrders();