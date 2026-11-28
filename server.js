const express = require('express');
const multer = require('multer');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = process.env.PORT || 3000;
const ROOT = __dirname;
const DATA_DIR = path.join(ROOT, 'data');
const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');
const DB_FILE = path.join(DATA_DIR, 'db.json');
const JWT_SECRET = process.env.JWT_SECRET || 'shopping-mall-dev-secret';

for (const dir of [DATA_DIR, UPLOAD_DIR]) {
  fs.mkdirSync(dir, { recursive: true });
}

/* ----------------------------- data store ----------------------------- */

const DEFAULT_DB = {
  users: [],
  products: [],
  orders: [],
};

function loadDB() {
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return { ...DEFAULT_DB, ...parsed };
  } catch {
    return { ...DEFAULT_DB };
  }
}

let db = loadDB();
let writeChain = Promise.resolve();

function saveDB() {
  const snapshot = JSON.stringify(db, null, 2);
  writeChain = writeChain.then(
    () =>
      new Promise((resolve, reject) => {
        fs.writeFile(DB_FILE, snapshot, (err) => (err ? reject(err) : resolve()));
      })
  );
  return writeChain;
}

function uid(prefix) {
  return prefix + '_' + crypto.randomBytes(6).toString('hex');
}

/* --------------------------- seed admin user --------------------------- */

async function seedAdmin() {
  const username = 'Dev';
  const password = '123';
  const existing = db.users.find((u) => u.username.toLowerCase() === username.toLowerCase());
  if (existing) return;
  const passwordHash = await bcrypt.hash(password, 10);
  db.users.push({ id: uid('usr'), username, passwordHash, role: 'admin' });
  await saveDB();
  console.log('[seed] admin account created -> username: Dev  password: 123');
}

/* ------------------------------- uploads ------------------------------- */

const ALLOWED = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase() || '.jpg';
    cb(null, uid('img') + ext);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 8 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (!ALLOWED.has(file.mimetype)) {
      return cb(new Error('Only JPG, PNG, WEBP and GIF images are allowed'));
    }
    cb(null, true);
  },
});

/* --------------------------------- app --------------------------------- */

const app = express();
app.use(express.json({ limit: '2mb' }));
app.use('/uploads', express.static(UPLOAD_DIR));
app.use(express.static(path.join(ROOT, 'public')));

function publicProduct(p) {
  return {
    id: p.id,
    name: p.name,
    description: p.description,
    price: p.price,
    quantity: p.quantity,
    category: p.category,
    image: p.image ? '/uploads/' + p.image : null,
    inStock: p.quantity > 0,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  };
}

function auth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Authentication required' });
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    const user = db.users.find((u) => u.id === payload.sub);
    if (!user) return res.status(401).json({ error: 'Invalid token' });
    req.user = user;
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

/* --------------------------------- auth -------------------------------- */

app.post('/api/auth/login', async (req, res) => {
  const { username, password } = req.body || {};
  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password are required' });
  }
  const user = db.users.find(
    (u) => u.username.toLowerCase() === String(username).toLowerCase()
  );
  if (!user) return res.status(401).json({ error: 'Invalid username or password' });
  const ok = await bcrypt.compare(String(password), user.passwordHash);
  if (!ok) return res.status(401).json({ error: 'Invalid username or password' });
  const token = jwt.sign({ sub: user.id, role: user.role }, JWT_SECRET, { expiresIn: '12h' });
  res.json({ token, user: { id: user.id, username: user.username, role: user.role } });
});

app.get('/api/auth/me', auth, (req, res) => {
  res.json({ user: { id: req.user.id, username: req.user.username, role: req.user.role } });
});

/* ------------------------------- products ------------------------------ */

app.get('/api/products', (req, res) => {
  const { search = '', category = '', sort = 'newest' } = req.query;
  let items = db.products.slice();

  if (search) {
    const q = String(search).toLowerCase();
    items = items.filter(
      (p) =>
        p.name.toLowerCase().includes(q) || (p.description || '').toLowerCase().includes(q)
    );
  }
  if (category && category !== 'all') {
    items = items.filter((p) => p.category === category);
  }

  const sorters = {
    newest: (a, b) => new Date(b.createdAt) - new Date(a.createdAt),
    'price-asc': (a, b) => a.price - b.price,
    'price-desc': (a, b) => b.price - a.price,
    name: (a, b) => a.name.localeCompare(b.name),
  };
  items.sort(sorters[sort] || sorters.newest);

  res.json({ products: items.map(publicProduct), total: items.length });
});

app.get('/api/categories', (req, res) => {
  const cats = [...new Set(db.products.map((p) => p.category).filter(Boolean))].sort();
  res.json({ categories: cats });
});

app.get('/api/products/:id', (req, res) => {
  const p = db.products.find((x) => x.id === req.params.id);
  if (!p) return res.status(404).json({ error: 'Product not found' });
  res.json({ product: publicProduct(p) });
});

function normalizeProduct(body) {
  const name = String(body.name || '').trim();
  const description = String(body.description || '').trim();
  const price = Number(body.price);
  const quantity = Number(body.quantity);
  const category = String(body.category || 'General').trim() || 'General';

  if (!name) throw new Error('Product name is required');
  if (!Number.isFinite(price) || price < 0) throw new Error('Price must be a positive number');
  if (!Number.isInteger(quantity) || quantity < 0) throw new Error('Quantity must be a whole number >= 0');
  return { name, description, price, quantity, category };
}

app.post('/api/products', auth, upload.single('image'), async (req, res) => {
  try {
    if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin only' });
    const data = normalizeProduct(req.body);
    const now = new Date().toISOString();
    const product = {
      id: uid('prd'),
      ...data,
      image: req.file ? req.file.filename : null,
      createdAt: now,
      updatedAt: now,
    };
    db.products.unshift(product);
    await saveDB();
    res.status(201).json({ product: publicProduct(product) });
  } catch (err) {
    if (req.file) fs.unlink(req.file.path, () => {});
    res.status(400).json({ error: err.message });
  }
});

app.put('/api/products/:id', auth, upload.single('image'), async (req, res) => {
  const p = db.products.find((x) => x.id === req.params.id);
  if (!p) return res.status(404).json({ error: 'Product not found' });
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin only' });
  try {
    const data = normalizeProduct(req.body);
    Object.assign(p, data, { updatedAt: new Date().toISOString() });
    if (req.file) {
      const old = p.image;
      p.image = req.file.filename;
      if (old) fs.unlink(path.join(UPLOAD_DIR, old), () => {});
    }
    await saveDB();
    res.json({ product: publicProduct(p) });
  } catch (err) {
    if (req.file) fs.unlink(req.file.path, () => {});
    res.status(400).json({ error: err.message });
  }
});

app.delete('/api/products/:id', auth, async (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin only' });
  const idx = db.products.findIndex((x) => x.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Product not found' });
  const [removed] = db.products.splice(idx, 1);
  if (removed.image) fs.unlink(path.join(UPLOAD_DIR, removed.image), () => {});
  await saveDB();
  res.json({ success: true });
});

/* -------------------------------- orders ------------------------------- */

app.post('/api/orders', async (req, res) => {
  const { items, customer } = req.body || {};
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Cart is empty' });
  }
  if (!customer || !customer.name || !customer.email) {
    return res.status(400).json({ error: 'Name and email are required' });
  }

  const lines = [];
  let total = 0;

  for (const item of items) {
    const p = db.products.find((x) => x.id === item.productId);
    if (!p) return res.status(404).json({ error: 'A product in your cart no longer exists' });
    const qty = Number(item.qty);
    if (!Number.isInteger(qty) || qty < 1) {
      return res.status(400).json({ error: 'Invalid quantity for ' + p.name });
    }
    if (qty > p.quantity) {
      return res.status(409).json({ error: `Only ${p.quantity} left of ${p.name}` });
    }
    lines.push({ productId: p.id, name: p.name, price: p.price, qty, image: p.image });
    total += p.price * qty;
  }

  for (const line of lines) {
    const p = db.products.find((x) => x.id === line.productId);
    p.quantity -= line.qty;
    p.updatedAt = new Date().toISOString();
  }

  const order = {
    id: uid('ord'),
    number: 'ORD-' + Date.now().toString(36).toUpperCase(),
    items: lines,
    customer: {
      name: String(customer.name).trim(),
      email: String(customer.email).trim(),
      phone: String(customer.phone || '').trim(),
      address: String(customer.address || '').trim(),
    },
    total: Math.round(total * 100) / 100,
    status: 'pending',
    createdAt: new Date().toISOString(),
  };
  db.orders.unshift(order);
  await saveDB();
  res.status(201).json({ order });
});

app.get('/api/orders', auth, (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin only' });
  res.json({ orders: db.orders });
});

app.patch('/api/orders/:id', auth, async (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin only' });
  const order = db.orders.find((o) => o.id === req.params.id);
  if (!order) return res.status(404).json({ error: 'Order not found' });
  const allowed = ['pending', 'paid', 'shipped', 'delivered', 'cancelled'];
  if (!allowed.includes(req.body.status)) {
    return res.status(400).json({ error: 'Invalid status' });
  }
  order.status = req.body.status;
  await saveDB();
  res.json({ order });
});

/* --------------------------------- stats ------------------------------- */

app.get('/api/stats', auth, (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin only' });
  const revenue = db.orders
    .filter((o) => o.status !== 'cancelled')
    .reduce((sum, o) => sum + o.total, 0);
  res.json({
    products: db.products.length,
    orders: db.orders.length,
    lowStock: db.products.filter((p) => p.quantity <= 5).length,
    outOfStock: db.products.filter((p) => p.quantity === 0).length,
    revenue: Math.round(revenue * 100) / 100,
  });
});

/* ------------------------------ error 404 ------------------------------ */

app.use((err, req, res, next) => {
  console.error(err);
  res.status(400).json({ error: err.message || 'Something went wrong' });
});

app.listen(PORT, async () => {
  await seedAdmin();
  console.log(`\n  Shopping Mall running at  http://localhost:${PORT}`);
  console.log(`  Admin login:  http://localhost:${PORT}/admin/login.html`);
  console.log(`  Username: Dev   Password: 123\n`);
});