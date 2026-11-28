/* --------------------------- storefront logic --------------------------- */

const grid = document.getElementById('product-grid');
const countEl = document.getElementById('result-count');
const searchEl = document.getElementById('search');
const categoryEl = document.getElementById('category');
const sortEl = document.getElementById('sort');

document.getElementById('year').textContent = new Date().getFullYear();

let state = { products: [], search: '', category: 'all', sort: 'newest' };
let searchTimer = null;

async function loadCategories() {
  try {
    const { categories } = await api('/categories');
    const current = categoryEl.value;
    categoryEl.innerHTML =
      '<option value="all">All categories</option>' +
      categories.map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join('');
    categoryEl.value = current || 'all';
  } catch {
    /* ignore */
  }
}

async function loadProducts() {
  const params = new URLSearchParams({
    search: state.search,
    category: state.category,
    sort: state.sort,
  });
  try {
    const data = await api('/products?' + params.toString());
    state.products = data.products;
    render();
  } catch (err) {
    countEl.textContent = '';
    grid.innerHTML = `<div class="empty"><span class="icon">⚠️</span>Could not load products. ${esc(err.message)}</div>`;
  }
}

function stockBadge(p) {
  if (p.quantity === 0) return '<span class="badge out">Out of stock</span>';
  if (p.quantity <= 5) return `<span class="badge low">Only ${p.quantity} left</span>`;
  return '<span class="badge ok">In stock</span>';
}

function render() {
  const items = state.products;
  countEl.textContent = `${items.length} product${items.length === 1 ? '' : 's'}`;

  if (items.length === 0) {
    grid.innerHTML = `<div class="empty"><span class="icon">📦</span>No products found. Try a different search.</div>`;
    return;
  }

  grid.innerHTML = items
    .map((p) => {
      const thumb = p.image
        ? `<img src="${esc(p.image)}" alt="${esc(p.name)}" loading="lazy" onerror="this.style.display='none';this.parentElement.textContent='🛍️'" />`
        : '🛍️';
      return `
      <article class="product">
        <div class="thumb">${thumb}</div>
        <div class="body">
          <span class="cat">${esc(p.category)}</span>
          <h3>${esc(p.name)}</h3>
          <p class="desc">${esc(p.description || '')}</p>
          <div class="foot">
            <span class="price">${money(p.price)} <small>/ pc</small></span>
            ${stockBadge(p)}
          </div>
          <button class="btn btn-primary btn-sm" style="margin-top:.5rem;width:100%"
            data-add="${esc(p.id)}" ${p.quantity === 0 ? 'disabled' : ''}>
            ${p.quantity === 0 ? 'Sold out' : 'Add to cart'}
          </button>
        </div>
      </article>`;
    })
    .join('');
}

grid.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-add]');
  if (!btn) return;
  const p = state.products.find((x) => x.id === btn.dataset.add);
  if (!p) return;
  Cart.add(p, 1);
  toast(`${p.name} added to cart`, 'success');
  btn.textContent = '✓ Added';
  setTimeout(() => {
    if (btn.isConnected) btn.textContent = 'Add to cart';
  }, 900);
});

searchEl.addEventListener('input', () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    state.search = searchEl.value.trim();
    loadProducts();
  }, 250);
});

categoryEl.addEventListener('change', () => {
  state.category = categoryEl.value;
  loadProducts();
});

sortEl.addEventListener('change', () => {
  state.sort = sortEl.value;
  loadProducts();
});

/* -------------------------------- cart -------------------------------- */

document.getElementById('cart-btn').addEventListener('click', openCart);

function openCart() {
  const items = Cart.read();

  if (items.length === 0) {
    openModal(`
      <div class="modal">
        <div class="modal-head"><h2>Your cart</h2><button class="btn btn-ghost btn-icon" data-close>✕</button></div>
        <div class="modal-body">
          <div class="empty" style="padding:2rem 0">
            <span class="icon">🛒</span>Your cart is empty.
          </div>
        </div>
        <div class="modal-foot"><button class="btn btn-primary" data-close>Continue shopping</button></div>
      </div>`);
    return;
  }

  renderCart();
}

function renderCart() {
  const items = Cart.read();
  const rows = items
    .map((i) => {
      const img = i.image
        ? `<img src="${esc(i.image)}" alt="" onerror="this.style.display='none';this.parentElement.textContent='🛍️'" />`
        : '<div class="noimg">🛍️</div>';
      return `
      <div class="cart-row">
        ${img}
        <div class="info">
          <strong>${esc(i.name)}</strong>
          <span>${money(i.price)} each</span>
        </div>
        <div class="qty">
          <div class="qty-box">
            <button data-dec="${esc(i.id)}">−</button>
            <span>${i.qty}</span>
            <button data-inc="${esc(i.id)}">+</button>
          </div>
        </div>
        <strong style="min-width:74px;text-align:right">${money(i.price * i.qty)}</strong>
        <button class="btn btn-ghost btn-icon" data-del="${esc(i.id)}" title="Remove">🗑️</button>
      </div>`;
    })
    .join('');

  openModal(`
    <div class="modal">
      <div class="modal-head"><h2>Your cart</h2><button class="btn btn-ghost btn-icon" data-close>✕</button></div>
      <div class="modal-body">
        ${rows}
        <div class="row" style="margin-top:1.1rem;justify-content:flex-end">
          <span class="muted">Total</span>
          <strong style="font-size:1.3rem">${money(Cart.total())}</strong>
        </div>
      </div>
      <div class="modal-foot">
        <button class="btn btn-ghost" id="clear-cart">Clear</button>
        <button class="btn btn-primary" id="checkout-btn">Checkout →</button>
      </div>
    </div>`);

  document.getElementById('clear-cart').onclick = () => {
    Cart.clear();
    renderCart();
  };
  document.getElementById('checkout-btn').onclick = openCheckout;

  document.querySelectorAll('[data-inc]').forEach((b) =>
    (b.onclick = () => {
      const it = Cart.read().find((x) => x.id === b.dataset.inc);
      if (it) Cart.setQty(it.id, it.qty + 1);
      renderCart();
    })
  );
  document.querySelectorAll('[data-dec]').forEach((b) =>
    (b.onclick = () => {
      const it = Cart.read().find((x) => x.id === b.dataset.dec);
      if (it) Cart.setQty(it.id, it.qty - 1);
      renderCart();
    })
  );
  document.querySelectorAll('[data-del]').forEach((b) =>
    (b.onclick = () => {
      Cart.setQty(b.dataset.del, 0);
      renderCart();
    })
  );
}

function openCheckout() {
  if (Cart.read().length === 0) {
    toast('Your cart is empty', 'error');
    return;
  }
  openModal(`
    <div class="modal">
      <div class="modal-head"><h2>Checkout</h2><button class="btn btn-ghost btn-icon" data-close>✕</button></div>
      <form id="checkout-form">
        <div class="modal-body">
          <div class="field"><label for="c-name">Full name *</label>
            <input type="text" id="c-name" required placeholder="Jane Doe" /></div>
          <div class="field"><label for="c-email">Email *</label>
            <input type="email" id="c-email" required placeholder="jane@example.com" /></div>
          <div class="field"><label for="c-phone">Phone</label>
            <input type="text" id="c-phone" placeholder="+1 555 0100" /></div>
          <div class="field" style="margin-bottom:0"><label for="c-address">Shipping address</label>
            <textarea id="c-address" placeholder="Street, city, postcode"></textarea></div>
          <div class="row" style="margin-top:1.1rem;justify-content:space-between">
            <span class="muted">Total to pay</span>
            <strong style="font-size:1.3rem">${money(Cart.total())}</strong>
          </div>
        </div>
        <div class="modal-foot">
          <button type="button" class="btn btn-ghost" id="back-to-cart">Back</button>
          <button type="submit" class="btn btn-primary" id="place-order">Place order</button>
        </div>
      </form>
    </div>`);

  document.getElementById('back-to-cart').onclick = renderCart;

  document.getElementById('checkout-form').onsubmit = async (e) => {
    e.preventDefault();
    const btn = document.getElementById('place-order');
    btn.disabled = true;
    btn.textContent = 'Placing…';
    try {
      const { order } = await api('/orders', {
        method: 'POST',
        json: {
          customer: {
            name: document.getElementById('c-name').value,
            email: document.getElementById('c-email').value,
            phone: document.getElementById('c-phone').value,
            address: document.getElementById('c-address').value,
          },
          items: Cart.read().map((i) => ({ productId: i.id, qty: i.qty })),
        },
      });
      Cart.clear();
      openModal(`
        <div class="modal">
          <div class="modal-head"><h2>Order placed 🎉</h2><button class="btn btn-ghost btn-icon" data-close>✕</button></div>
          <div class="modal-body">
            <p>Thanks, ${esc(order.customer.name)}! Your order <strong>${esc(order.number)}</strong>
               has been received and will be processed shortly.</p>
            <div class="row" style="justify-content:space-between;margin-top:1rem">
              <span class="muted">Total</span>
              <strong>${money(order.total)}</strong>
            </div>
          </div>
          <div class="modal-foot"><button class="btn btn-primary" data-close>Keep shopping</button></div>
        </div>`);
    } catch (err) {
      toast(err.message, 'error');
      btn.disabled = false;
      btn.textContent = 'Place order';
    }
  };
}

/* ------------------------------ boot ------------------------------ */

updateCartBadge();
loadCategories();
loadProducts();