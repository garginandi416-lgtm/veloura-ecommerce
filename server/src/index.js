import express from 'express';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, '..', 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');
const SECRET = process.env.JWT_SECRET || 'change-this-veloura-development-secret';
const app = express();
app.use(cors({ origin: process.env.CLIENT_URL || 'http://localhost:5173' }));
app.use(express.json({ limit: '1mb' }));

const initialProducts = [
  { name:'Sculpted Ceramic Vase',category:'Home & Living',price:2499,compareAt:3299,stock:18,featured:true,rating:4.9,image:'https://images.unsplash.com/photo-1578500494198-246f612d3b3d?w=900',description:'A sculptural accent in a softly textured ceramic finish. Designed to bring quiet character to shelves and tables.' },
  { name:'Everyday Leather Tote',category:'Fashion',price:4299,compareAt:5499,stock:12,featured:true,rating:4.8,image:'https://images.unsplash.com/photo-1590877881098-6e7a8a4a5c89?w=900',description:'A versatile carryall with clean lines, considered details and room for everyday essentials.' },
  { name:'Minimal Chronograph',category:'Accessories',price:6899,compareAt:7999,stock:9,featured:true,rating:4.9,image:'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=900',description:'A refined timepiece with a timeless silhouette, made for workdays and weekends.' },
  { name:'Amber Glass Skincare Set',category:'Beauty',price:1899,compareAt:2399,stock:22,featured:false,rating:4.7,image:'https://images.unsplash.com/photo-1608248543803-ba4f8c70ae0b?w=900',description:'A considered daily ritual presented in warm amber glass. Gentle, uncomplicated essentials.' },
  { name:'Studio Wireless Headphones',category:'Electronics',price:7999,compareAt:9999,stock:7,featured:true,rating:4.8,image:'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=900',description:'Immersive sound, understated styling and comfort for long listening sessions.' },
  { name:'Linen Table Set',category:'Home & Living',price:1599,compareAt:1999,stock:20,featured:false,rating:4.6,image:'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?w=900',description:'Relaxed texture and natural tones for a beautifully composed table.' },
  { name:'Classic Leather Sneakers',category:'Fashion',price:3599,compareAt:4299,stock:14,featured:false,rating:4.7,image:'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=900',description:'A clean everyday sneaker designed to pair effortlessly with your wardrobe.' },
  { name:'Desk Object No. 04',category:'Accessories',price:1299,compareAt:0,stock:30,featured:false,rating:4.5,image:'https://images.unsplash.com/photo-1494438639946-1ebd1d20bf85?w=900',description:'A small functional object with a sculptural presence for your workspace.' }
];

async function readDB() {
  try { return JSON.parse(await fs.readFile(DB_FILE, 'utf8')); }
  catch (error) {
    if (error.code !== 'ENOENT') throw error;
    const now = new Date().toISOString();
    const db = { users: [], products: initialProducts.map(p => ({ ...p, _id: randomUUID(), createdAt: now, updatedAt: now })), carts: [], orders: [] };
    await writeDB(db);
    return db;
  }
}
async function writeDB(db) {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const temp = `${DB_FILE}.tmp`;
  await fs.writeFile(temp, JSON.stringify(db, null, 2));
  await fs.rename(temp, DB_FILE);
}
const safeUser = ({ _id, name, email, role }) => ({ _id, name, email, role });
const makeToken = user => jwt.sign({ id: user._id }, SECRET, { expiresIn: '7d' });
const wrap = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const auth = wrap(async (req, res, next) => {
  const token = (req.headers.authorization || '').replace(/^Bearer\s+/, '');
  if (!token) return res.status(401).json({ message: 'Please sign in.' });
  try {
    const decoded = jwt.verify(token, SECRET);
    const db = await readDB();
    const user = db.users.find(u => u._id === decoded.id);
    if (!user) return res.status(401).json({ message: 'Account not found.' });
    req.user = user; req.db = db; next();
  } catch { return res.status(401).json({ message: 'Invalid or expired session.' }); }
});
const admin = (req, res, next) => req.user?.role === 'admin' ? next() : res.status(403).json({ message: 'Admin access required.' });
const cartFor = (db, userId) => db.carts.find(c => c.user === userId) || { user: userId, items: [] };
const populatedCart = (db, cart) => cart.items.map(i => ({ product: db.products.find(p => p._id === i.productId), quantity: i.quantity })).filter(i => i.product);

app.get('/api/health', (req, res) => res.json({ status: 'ok', storage: 'local-json' }));
app.post('/api/auth/register', wrap(async (req, res) => {
  const { name, email, password } = req.body;
  if (!name || !email || !password || password.length < 8) return res.status(400).json({ message: 'Name, email and a password of at least 8 characters are required.' });
  const db = await readDB(); const normalized = email.trim().toLowerCase();
  if (db.users.some(u => u.email === normalized)) return res.status(409).json({ message: 'An account with this email already exists.' });
  const now = new Date().toISOString();
  const user = { _id: randomUUID(), name: name.trim(), email: normalized, password: await bcrypt.hash(password, 12), role: 'customer', createdAt: now, updatedAt: now };
  db.users.push(user); await writeDB(db);
  res.status(201).json({ token: makeToken(user), user: safeUser(user) });
}));
app.post('/api/auth/login', wrap(async (req, res) => {
  const db = await readDB(); const user = db.users.find(u => u.email === String(req.body.email || '').trim().toLowerCase());
  if (!user || !await bcrypt.compare(req.body.password || '', user.password)) return res.status(401).json({ message: 'Email or password is incorrect.' });
  res.json({ token: makeToken(user), user: safeUser(user) });
}));
app.get('/api/auth/me', auth, (req, res) => res.json({ user: safeUser(req.user) }));

app.get('/api/products', wrap(async (req, res) => {
  const db = await readDB(); const { q, category, sort, min, max, featured } = req.query;
  let products = db.products.filter(p => (!category || category === 'All' || p.category === category) && (!q || `${p.name} ${p.description} ${p.category}`.toLowerCase().includes(q.toLowerCase())) && (!min || p.price >= Number(min)) && (!max || p.price <= Number(max)) && (featured !== 'true' || p.featured));
  products.sort(sort === 'price_asc' ? (a,b)=>a.price-b.price : sort === 'price_desc' ? (a,b)=>b.price-a.price : sort === 'newest' ? (a,b)=>new Date(b.createdAt)-new Date(a.createdAt) : (a,b)=>Number(b.featured)-Number(a.featured));
  res.json(products);
}));
app.get('/api/products/:id', wrap(async (req, res) => {
  const db = await readDB(); const product = db.products.find(p => p._id === req.params.id);
  if (!product) return res.status(404).json({ message: 'Product not found.' }); res.json(product);
}));

app.get('/api/cart', auth, (req, res) => res.json(populatedCart(req.db, cartFor(req.db, req.user._id))));
app.post('/api/cart', auth, wrap(async (req, res) => {
  const db = req.db; const { productId, quantity = 1 } = req.body; const product = db.products.find(p => p._id === productId);
  if (!product) return res.status(404).json({ message: 'Product not found.' });
  const amount = Math.max(1, Number(quantity) || 1); if (product.stock < amount) return res.status(400).json({ message: 'Not enough stock available.' });
  let cart = cartFor(db, req.user._id); if (!db.carts.includes(cart)) db.carts.push(cart);
  const item = cart.items.find(i => i.productId === productId);
  if (item) item.quantity = Math.min(item.quantity + amount, product.stock); else cart.items.push({ productId, quantity: amount });
  await writeDB(db); res.json(populatedCart(db, cart));
}));
app.patch('/api/cart/:productId', auth, wrap(async (req, res) => {
  const db = req.db; const cart = cartFor(db, req.user._id); const item = cart.items.find(i => i.productId === req.params.productId);
  const product = db.products.find(p => p._id === req.params.productId);
  if (!item || !product) return res.status(404).json({ message: 'Cart item not found.' });
  const quantity = Number(req.body.quantity); if (quantity <= 0) cart.items = cart.items.filter(i => i.productId !== req.params.productId);
  else if (quantity <= product.stock) item.quantity = quantity; else return res.status(400).json({ message: 'Quantity exceeds available stock.' });
  await writeDB(db); res.json(populatedCart(db, cart));
}));
app.delete('/api/cart/:productId', auth, wrap(async (req, res) => {
  const db = req.db; const cart = cartFor(db, req.user._id); cart.items = cart.items.filter(i => i.productId !== req.params.productId); await writeDB(db); res.json(populatedCart(db, cart));
}));

app.post('/api/orders', auth, wrap(async (req, res) => {
  const db = req.db; const { shipping, paymentMethod = 'COD' } = req.body;
  if (!shipping?.name || !shipping?.phone || !shipping?.address || !shipping?.city || !shipping?.pincode) return res.status(400).json({ message: 'Complete all shipping details.' });
  if (paymentMethod !== 'COD') return res.status(400).json({ message: 'This starter currently supports Cash on Delivery only.' });
  const cart = cartFor(db, req.user._id); if (!cart.items.length) return res.status(400).json({ message: 'Your cart is empty.' });
  const items = [];
  for (const entry of cart.items) { const p = db.products.find(x => x._id === entry.productId); if (!p || p.stock < entry.quantity) return res.status(400).json({ message: 'An item is unavailable or out of stock.' }); items.push({ product: p._id, name: p.name, image: p.image, price: p.price, quantity: entry.quantity }); }
  const total = items.reduce((sum, i) => sum + i.price * i.quantity, 0); const now = new Date().toISOString();
  const order = { _id: randomUUID(), user: req.user._id, items, shipping, total, paymentMethod, status: 'Placed', createdAt: now, updatedAt: now };
  for (const entry of cart.items) db.products.find(p => p._id === entry.productId).stock -= entry.quantity;
  db.orders.push(order); cart.items = []; await writeDB(db); res.status(201).json(order);
}));
app.get('/api/orders/my', auth, (req, res) => res.json(req.db.orders.filter(o => o.user === req.user._id).sort((a,b)=>new Date(b.createdAt)-new Date(a.createdAt))));

app.get('/api/admin/products', auth, admin, (req, res) => res.json(req.db.products.sort((a,b)=>new Date(b.createdAt)-new Date(a.createdAt))));
app.post('/api/admin/products', auth, admin, wrap(async (req, res) => {
  const db = req.db; const p = { ...req.body, _id: randomUUID(), price: Number(req.body.price), stock: Number(req.body.stock ?? 10), featured: Boolean(req.body.featured), createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
  if (!p.name || !p.category || !Number.isFinite(p.price) || p.price < 0) return res.status(400).json({ message: 'Enter a product name, category and valid price.' });
  db.products.push(p); await writeDB(db); res.status(201).json(p);
}));
app.patch('/api/admin/products/:id', auth, admin, wrap(async (req, res) => {
  const db = req.db; const p = db.products.find(x => x._id === req.params.id); if (!p) return res.status(404).json({ message: 'Product not found.' });
  Object.assign(p, req.body, { updatedAt: new Date().toISOString() }); if (p.price !== undefined) p.price = Number(p.price); await writeDB(db); res.json(p);
}));
app.delete('/api/admin/products/:id', auth, admin, wrap(async (req, res) => {
  const db = req.db; db.products = db.products.filter(p => p._id !== req.params.id); for (const c of db.carts) c.items = c.items.filter(i => i.productId !== req.params.id); await writeDB(db); res.json({ message: 'Product deleted.' });
}));
app.get('/api/admin/orders', auth, admin, (req, res) => res.json(req.db.orders.map(o => ({ ...o, user: safeUser(req.db.users.find(u => u._id === o.user) || {}) })).sort((a,b)=>new Date(b.createdAt)-new Date(a.createdAt))));
app.patch('/api/admin/orders/:id', auth, admin, wrap(async (req, res) => {
  const db = req.db; const allowed = ['Placed','Processing','Shipped','Delivered','Cancelled']; if (!allowed.includes(req.body.status)) return res.status(400).json({ message: 'Invalid order status.' });
  const order = db.orders.find(o => o._id === req.params.id); if (!order) return res.status(404).json({ message: 'Order not found.' }); order.status = req.body.status; order.updatedAt = new Date().toISOString(); await writeDB(db); res.json(order);
}));

app.use((err, req, res, next) => { console.error(err); res.status(500).json({ message: err.message || 'Server error.' }); });
const port = process.env.PORT || 5000;
await readDB();
app.listen(port, () => console.log(`Veloura API running on http://localhost:${port} (local JSON storage)`));
