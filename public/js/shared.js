/* ---------------- tiny helpers shared by every page ---------------- */

const API = '/api';

function money(n) {
  return '$' + Number(n).toFixed(2);
}

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

async function api(path, options = {}) {
  const opts = { ...options };
  const headers = { ...(options.headers || {}) };
  const token = localStorage.getItem('token');
  if (token) headers['Authorization'] = 'Bearer ' + token;
  if (options.json) {
    headers['Content-Type'] = 'application/json';
    opts.body = JSON.stringify(options.json);
    delete opts.json;
  }
  opts.headers = headers;

  const res = await fetch(API + path, opts);
  let data = {};
  const text = await res.text();
  if (text) {
    try { data = JSON.parse(text); } catch { data = { error: text }; }
  }
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

function toast(message, type = '') {
  const root = document.getElementById('toast-root');
  if (!root) return;
  const el = document.createElement('div');
  el.className = 'toast ' + type;
  el.textContent = message;
  root.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transition = 'opacity 0.3s';
    setTimeout(() => el.remove(), 300);
  }, 2600);
}

function openModal(html) {
  const root = document.getElementById('modal-root');
  root.innerHTML = `<div class="modal-backdrop">${html}</div>`;
  const backdrop = root.querySelector('.modal-backdrop');
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) closeModal();
  });
  root.querySelectorAll('[data-close]').forEach((b) =>
    b.addEventListener('click', closeModal)
  );
  document.addEventListener('keydown', escClose);
}

function escClose(e) {
  if (e.key === 'Escape') closeModal();
}

function closeModal() {
  const root = document.getElementById('modal-root');
  if (root) root.innerHTML = '';
  document.removeEventListener('keydown', escClose);
}

/* ------------------------------- cart ------------------------------- */

const Cart = {
  read() {
    try {
      return JSON.parse(localStorage.getItem('cart') || '[]');
    } catch {
      return [];
    }
  },
  write(items) {
    localStorage.setItem('cart', JSON.stringify(items));
    updateCartBadge();
  },
  add(product, qty = 1) {
    const items = this.read();
    const found = items.find((i) => i.id === product.id);
    if (found) found.qty += qty;
    else
      items.push({
        id: product.id,
        name: product.name,
        price: product.price,
        image: product.image,
        qty,
      });
    this.write(items);
    updateCartBadge();
  },
  setQty(id, qty) {
    let items = this.read();
    if (qty <= 0) items = items.filter((i) => i.id !== id);
    else items = items.map((i) => (i.id === id ? { ...i, qty } : i));
    this.write(items);
  },
  clear() {
    this.write([]);
  },
  count() {
    return this.read().reduce((s, i) => s + i.qty, 0);
  },
  total() {
    return this.read().reduce((s, i) => s + i.qty * i.price, 0);
  },
};

function updateCartBadge() {
  const el = document.getElementById('cart-count');
  if (el) el.textContent = Cart.count();
}