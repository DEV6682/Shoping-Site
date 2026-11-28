/* ------------------------- admin product manager ------------------------- */

initAdminChrome('products');

const tbody = document.getElementById('product-rows');
let products = [];

function productThumb(p) {
  if (p.image) {
    return `<img src="${esc(p.image)}" alt="" onerror="this.style.display='none';this.parentElement.textContent='🛍️'" />`;
  }
  return '🛍️';
}

function stockCell(qty) {
  if (qty === 0) return '<span class="badge out">Out of stock</span>';
  if (qty <= 5) return `<span class="badge low">${qty} left</span>`;
  return `<span class="badge ok">${qty} in stock</span>`;
}

async function loadProducts() {
  try {
    const data = await api('/products');
    products = data.products;
    render();
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="6" class="muted">${esc(err.message)}</td></tr>`;
  }
}

function render() {
  if (products.length === 0) {
    tbody.innerHTML = '<tr><td colspan="6" class="muted">No products yet. Click “Add new product” to create one.</td></tr>';
    return;
  }
  tbody.innerHTML = products
    .map(
      (p) => `
      <tr>
        <td>
          <div class="cell-product">
            <div class="mini">${productThumb(p)}</div>
            <div class="meta">
              <strong>${esc(p.name)}</strong>
              <span>${esc((p.description || '').slice(0, 48))}${(p.description || '').length > 48 ? '…' : ''}</span>
            </div>
          </div>
        </td>
        <td>${esc(p.category)}</td>
        <td><strong>${money(p.price)}</strong></td>
        <td>${stockCell(p.quantity)}</td>
        <td>
          <div class="qty-box">
            <button data-minus="${esc(p.id)}" title="Decrease">−</button>
            <span>${p.quantity}</span>
            <button data-plus="${esc(p.id)}" title="Increase">+</button>
          </div>
        </td>
        <td style="text-align:right;white-space:nowrap">
          <button class="btn btn-sm" data-edit="${esc(p.id)}">Edit</button>
          <button class="btn btn-sm btn-danger" data-delete="${esc(p.id)}">Delete</button>
        </td>
      </tr>`
    )
    .join('');
}

tbody.addEventListener('click', async (e) => {
  const plus = e.target.closest('[data-plus]');
  const minus = e.target.closest('[data-minus]');
  const edit = e.target.closest('[data-edit]');
  const del = e.target.closest('[data-delete]');

  if (plus || minus) {
    const id = plus ? plus.dataset.plus : minus.dataset.minus;
    const p = products.find((x) => x.id === id);
    if (!p) return;
    const delta = plus ? 1 : -1;
    const newQty = p.quantity + delta;
    if (newQty < 0) return;
    try {
      await api('/products/' + id, {
        method: 'PUT',
        json: {
          name: p.name,
          description: p.description,
          price: p.price,
          quantity: newQty,
          category: p.category,
        },
      });
      p.quantity = newQty;
      render();
      toast(`${p.name}: quantity → ${newQty}`, 'success');
    } catch (err) {
      toast(err.message, 'error');
    }
    return;
  }

  if (edit) openProductForm(products.find((x) => x.id === edit.dataset.edit));
  if (del) confirmDelete(products.find((x) => x.id === del.dataset.delete));
});

/* ----------------------------- add / edit ----------------------------- */

function openProductForm(existing) {
  const editing = !!existing;
  const p = existing || { name: '', description: '', price: '', quantity: 0, category: 'General', image: null };

  openModal(`
    <div class="modal">
      <div class="modal-head">
        <h2>${editing ? 'Edit product' : 'Add new product'}</h2>
        <button class="btn btn-ghost btn-icon" data-close>✕</button>
      </div>
      <form id="product-form">
        <div class="modal-body">
          <div class="field">
            <label for="f-name">Product name *</label>
            <input type="text" id="f-name" required value="${esc(p.name)}" placeholder="e.g. Wireless Headphones" />
          </div>
          <div class="field">
            <label for="f-category">Category</label>
            <input type="text" id="f-category" value="${esc(p.category)}" placeholder="e.g. Electronics" />
          </div>
          <div class="field">
            <label for="f-price">Price ($) *</label>
            <input type="number" id="f-price" min="0" step="0.01" required value="${esc(p.price)}" placeholder="0.00" />
          </div>
          <div class="field">
            <label for="f-quantity">Quantity *</label>
            <input type="number" id="f-quantity" min="0" step="1" required value="${esc(p.quantity)}" />
            <small>How many units are available in stock.</small>
          </div>
          <div class="field">
            <label for="f-description">Description</label>
            <textarea id="f-description" placeholder="Short description of the product">${esc(p.description)}</textarea>
          </div>
          <div class="field" style="margin-bottom:0">
            <label>Product image</label>
            <div class="image-drop">
              ${editing && p.image ? `<img class="preview-thumb" src="${esc(p.image)}" alt="" />` : ''}
              <div>Choose a JPG, PNG, WEBP or GIF (max 8 MB)</div>
              <input type="file" id="f-image" accept="image/jpeg,image/png,image/webp,image/gif" />
              ${editing && p.image ? '<div style="margin-top:.5rem">Leave empty to keep the current image.</div>' : ''}
            </div>
          </div>
        </div>
        <div class="modal-foot">
          <button type="button" class="btn btn-ghost" data-close>Cancel</button>
          <button type="submit" class="btn btn-primary" id="save-product">
            ${editing ? 'Save changes' : 'Create product'}
          </button>
        </div>
      </form>
    </div>`);

  const fileInput = document.getElementById('f-image');
  fileInput.addEventListener('change', () => {
    const drop = fileInput.closest('.image-drop');
    const old = drop.querySelector('.preview-thumb');
    if (old) old.remove();
    const f = fileInput.files[0];
    if (!f) return;
    const url = URL.createObjectURL(f);
    const img = document.createElement('img');
    img.className = 'preview-thumb';
    img.src = url;
    drop.insertBefore(img, drop.firstChild);
    img.onload = () => URL.revokeObjectURL(url);
  });

  document.getElementById('product-form').onsubmit = async (e) => {
    e.preventDefault();
    const btn = document.getElementById('save-product');
    const file = fileInput.files[0];
    const payload = {
      name: document.getElementById('f-name').value.trim(),
      category: document.getElementById('f-category').value.trim() || 'General',
      price: document.getElementById('f-price').value,
      quantity: document.getElementById('f-quantity').value,
      description: document.getElementById('f-description').value.trim(),
    };

    let res, err;
    try {
      if (file) {
        const fd = new FormData();
        fd.append('name', payload.name);
        fd.append('category', payload.category);
        fd.append('price', payload.price);
        fd.append('quantity', payload.quantity);
        fd.append('description', payload.description);
        fd.append('image', file);
        res = await fetch(API + (editing ? '/products/' + p.id : '/products'), {
          method: editing ? 'PUT' : 'POST',
          headers: { Authorization: 'Bearer ' + localStorage.getItem('token') },
          body: fd,
        });
      } else {
        res = await api(editing ? '/products/' + p.id : '/products', {
          method: editing ? 'PUT' : 'POST',
          json: payload,
        });
        return finish(res);
      }
      err = await res.text();
      let data = {};
      try { data = JSON.parse(err); } catch { data = {}; }
      if (!res.ok) throw new Error(data.error || `Save failed (${res.status})`);
      return finish(data);
    } catch (error) {
      toast(error.message, 'error');
      btn.disabled = false;
      btn.textContent = editing ? 'Save changes' : 'Create product';
    }

    function finish(data) {
      toast(editing ? 'Product updated' : 'Product created', 'success');
      closeModal();
      loadProducts();
    }
  };
}

document.getElementById('new-product').addEventListener('click', () => openProductForm(null));

/* ------------------------------- delete ------------------------------- */

function confirmDelete(p) {
  if (!p) return;
  openModal(`
    <div class="modal">
      <div class="modal-head">
        <h2>Delete product</h2>
        <button class="btn btn-ghost btn-icon" data-close>✕</button>
      </div>
      <div class="modal-body">
        <p>Are you sure you want to delete <strong>${esc(p.name)}</strong>? This cannot be undone.</p>
      </div>
      <div class="modal-foot">
        <button class="btn btn-ghost" data-close>Cancel</button>
        <button class="btn btn-danger" id="confirm-delete">Delete</button>
      </div>
    </div>`);

  document.getElementById('confirm-delete').onclick = async () => {
    try {
      await api('/products/' + p.id, { method: 'DELETE' });
      toast('Product deleted', 'success');
      closeModal();
      loadProducts();
    } catch (err) {
      toast(err.message, 'error');
    }
  };
}

loadProducts();