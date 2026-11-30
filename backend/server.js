const path = require('path');
const fs = require('fs');
const os = require('os');
const express = require('express');
const cors = require('cors');
const multer = require('multer');
const { db, transaction } = require('./database');

const app = express();
const PORT = Number(process.env.PORT) || 5000;

app.use(cors());
app.use(express.json());

// --- Image upload ---
const uploadDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase() || '.png';
    const unique = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, `product-${unique}${ext}`);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = ['.jpg', '.jpeg', '.png', '.gif', '.webp'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (!allowed.includes(ext)) {
      return cb(new Error('ไฟล์รูปภาพต้องเป็น JPG, PNG, GIF หรือ WebP เท่านั้น'));
    }
    cb(null, true);
  }
});

app.use('/uploads', express.static(uploadDir));

app.post('/api/upload', upload.single('image'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'กรุณาเลือกไฟล์รูปภาพ' });
  }
  res.json({ url: `/uploads/${req.file.filename}` });
});

app.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    return res.status(400).json({ error: err.message });
  }
  if (err) {
    try {
      fs.appendFileSync(path.join(__dirname, 'errors.log'), `[${new Date().toISOString()}] ${req.method} ${req.originalUrl}\n${err.stack || err.message}\n---\n`);
    } catch (e) {}
    return res.status(400).json({ error: err.message });
  }
  next();
});

// ========== API Routes ==========

// ---- Categories ----
app.get('/api/categories', (req, res) => {
  const categories = db.prepare('SELECT * FROM categories ORDER BY name').all();
  res.json(categories);
});

app.post('/api/categories', (req, res) => {
  const { name } = req.body;
  if (!name || !name.trim()) {
    return res.status(400).json({ error: 'กรุณากรอกชื่อประเภทสินค้า' });
  }
  try {
    const result = db.prepare('INSERT INTO categories (name) VALUES (?)').run(name.trim());
    db.prepare('INSERT INTO activity_log (type, description) VALUES (?, ?)').run('category', `เพิ่มประเภทสินค้า: ${name.trim()}`);
    res.json({ id: Number(result.lastInsertRowid), name: name.trim() });
  } catch (e) {
    res.status(400).json({ error: 'ชื่อประเภทสินค้านี้มีอยู่แล้ว' });
  }
});

app.put('/api/categories/:id', (req, res) => {
  const { name } = req.body;
  if (!name || !name.trim()) {
    return res.status(400).json({ error: 'กรุณากรอกชื่อประเภทสินค้า' });
  }
  const category = db.prepare('SELECT * FROM categories WHERE id = ?').get(req.params.id);
  if (!category) {
    return res.status(404).json({ error: 'ไม่พบประเภทสินค้า' });
  }
  try {
    db.prepare('UPDATE categories SET name = ? WHERE id = ?').run(name.trim(), req.params.id);
    res.json({ id: Number(req.params.id), name: name.trim() });
  } catch (e) {
    res.status(400).json({ error: 'ชื่อประเภทสินค้านี้มีอยู่แล้ว' });
  }
});

app.delete('/api/categories/:id', (req, res) => {
  const products = db.prepare('SELECT COUNT(*) as count FROM products WHERE category_id = ?').get(req.params.id);
  if (products.count > 0) {
    return res.status(400).json({ error: 'ไม่สามารถลบได้ เนื่องจากมีสินค้าอยู่ในประเภทนี้' });
  }
  db.prepare('DELETE FROM categories WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

// ---- Sizes ----
app.get('/api/sizes', (req, res) => {
  const sizes = db.prepare(`
    SELECT s.*, (SELECT COUNT(*) FROM product_sizes ps WHERE ps.size_id = s.id) as usage_count
    FROM sizes s
    ORDER BY s.id
  `).all();
  res.json(sizes);
});

app.post('/api/sizes', (req, res) => {
  const { name } = req.body;
  if (!name || !name.trim()) {
    return res.status(400).json({ error: 'กรุณากรอกชื่อขนาด' });
  }
  try {
    const result = db.prepare('INSERT INTO sizes (name) VALUES (?)').run(name.trim());
    db.prepare('INSERT INTO activity_log (type, description) VALUES (?, ?)').run('size', `เพิ่มขนาด: ${name.trim()}`);
    res.json({ id: Number(result.lastInsertRowid), name: name.trim() });
  } catch (e) {
    res.status(400).json({ error: 'ขนาดนี้มีอยู่แล้ว' });
  }
});

app.put('/api/sizes/:id', (req, res) => {
  const { name } = req.body;
  if (!name || !name.trim()) {
    return res.status(400).json({ error: 'กรุณากรอกชื่อขนาด' });
  }
  try {
    db.prepare('UPDATE sizes SET name = ? WHERE id = ?').run(name.trim(), req.params.id);
    res.json({ id: Number(req.params.id), name: name.trim() });
  } catch (e) {
    res.status(400).json({ error: 'ขนาดนี้มีอยู่แล้ว' });
  }
});

app.delete('/api/sizes/:id', (req, res) => {
  const usage = db.prepare('SELECT COUNT(*) as count FROM product_sizes WHERE size_id = ?').get(req.params.id);
  if (usage.count > 0) {
    return res.status(400).json({ error: 'ไม่สามารถลบได้ เนื่องจากมีสินค้าที่ใช้ขนาดนี้อยู่' });
  }
  db.prepare('DELETE FROM sizes WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

// ---- Products ----
app.get('/api/products', (req, res) => {
  const products = db.prepare(`
    SELECT p.*, c.name as category_name,
           (SELECT COALESCE(SUM(ps.quantity), 0) FROM product_sizes ps WHERE ps.product_id = p.id) as total_stock
    FROM products p
    LEFT JOIN categories c ON p.category_id = c.id
    ORDER BY p.name
  `).all();

  const sizesStmt = db.prepare(`
    SELECT ps.id, ps.size_id, s.name as size_name, ps.quantity
    FROM product_sizes ps
    JOIN sizes s ON ps.size_id = s.id
    WHERE ps.product_id = ?
    ORDER BY s.id
  `);

  const result = products.map(p => {
    p.sizes = sizesStmt.all(p.id);
    return p;
  });

  res.json(result);
});

app.get('/api/products/:id', (req, res) => {
  const product = db.prepare(`
    SELECT p.*, c.name as category_name
    FROM products p
    LEFT JOIN categories c ON p.category_id = c.id
    WHERE p.id = ?
  `).get(req.params.id);
  if (!product) {
    return res.status(404).json({ error: 'ไม่พบสินค้า' });
  }
  const sizes = db.prepare(`
    SELECT ps.id, ps.size_id, s.name as size_name, ps.quantity
    FROM product_sizes ps
    JOIN sizes s ON ps.size_id = s.id
    WHERE ps.product_id = ?
    ORDER BY s.id
  `).all(product.id);
  product.sizes = sizes;
  product.stock_dates = [];
  res.json(product);
});

const todayLocal = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };

// แปลงวันที่ YYYY-MM-DD เป็น DD/MM/YYYY (พ.ศ.) เพื่อให้ Excel แสดงเป็น วัน/เดือน/ปี
const formatDateDMY = (value) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value || ''));
  if (!m) return value || '';
  const [, y, mo, d] = m;
  return `${d}/${mo}/${Number(y) + 543}`;
};

app.post('/api/products', (req, res) => {
  const { name, category_id, price, description, image, sizes } = req.body;
  if (!name || !name.trim()) {
    return res.status(400).json({ error: 'กรุณากรอกชื่อสินค้า' });
  }

  const date = /^\d{4}-\d{2}-\d{2}$/.test(String(req.body.date || '')) ? String(req.body.date) : todayLocal();

  const insertProduct = transaction(() => {
    const result = db.prepare('INSERT INTO products (name, category_id, price, description, image) VALUES (?, ?, ?, ?, ?)')
      .run(name.trim(), category_id || null, price || 0, description || '', image || null);

    const productId = Number(result.lastInsertRowid);

    if (Array.isArray(sizes)) {
      const insertSize = db.prepare('INSERT INTO product_sizes (product_id, size_id, quantity) VALUES (?, ?, ?)');
      const upsertSbd = db.prepare(`
        INSERT INTO stock_by_date (product_size_id, date, quantity) VALUES (?, ?, ?)
        ON CONFLICT(product_size_id, date) DO UPDATE SET quantity = excluded.quantity
      `);
      const delOtherSbd = db.prepare('DELETE FROM stock_by_date WHERE product_size_id = ? AND date != ?');
      for (const item of sizes) {
        if (item.size_id) {
          try {
            const qty = Number(item.quantity) || 0;
            const r = insertSize.run(productId, item.size_id, qty);
            const psId = Number(r.lastInsertRowid);
            delOtherSbd.run(psId, date);
            upsertSbd.run(psId, date, qty);
          } catch (e) {
            if (/FOREIGN KEY/.test(e.message)) continue; // ข้าม size ที่ไม่มีอยู่ในตารางแล้ว
            throw e;
          }
        }
      }
    }
    return productId;
  });

  const productId = insertProduct();
  db.prepare('INSERT INTO activity_log (type, description) VALUES (?, ?)').run('product', `เพิ่มสินค้า: ${name.trim()}`);
  res.json({ id: productId, message: 'เพิ่มสินค้าสำเร็จ' });
});

app.put('/api/products/:id', (req, res) => {
  const { name, category_id, price, description, image, sizes } = req.body;
  if (!name || !name.trim()) {
    return res.status(400).json({ error: 'กรุณากรอกชื่อสินค้า' });
  }

  const date = /^\d{4}-\d{2}-\d{2}$/.test(String(req.body.date || '')) ? String(req.body.date) : todayLocal();

  const updateProduct = transaction(() => {
    db.prepare('UPDATE products SET name = ?, category_id = ?, price = ?, description = ?, image = ? WHERE id = ?')
      .run(name.trim(), category_id || null, price || 0, description || '', image || null, req.params.id);

    // Sizes เดิมใน DB
    const existing = db.prepare('SELECT id, size_id, quantity FROM product_sizes WHERE product_id = ?').all(req.params.id);
    const existingBySize = new Map(existing.map(r => [r.size_id, r.id]));

    const incoming = Array.isArray(sizes) ? sizes.filter(s => s.size_id) : [];
    const incomingSizeIds = new Set(incoming.map(s => Number(s.size_id)));

    const insertSize = db.prepare('INSERT INTO product_sizes (product_id, size_id, quantity) VALUES (?, ?, ?)');
    const updateSizeQty = db.prepare('UPDATE product_sizes SET quantity = ? WHERE id = ?');
    const upsertSbd = db.prepare(`
      INSERT INTO stock_by_date (product_size_id, date, quantity) VALUES (?, ?, ?)
      ON CONFLICT(product_size_id, date) DO UPDATE SET quantity = excluded.quantity
    `);
    const delOtherSbd = db.prepare('DELETE FROM stock_by_date WHERE product_size_id = ? AND date != ?');

    for (const item of incoming) {
      const sid = Number(item.size_id);
      const qty = Number(item.quantity) || 0;
      let psId;
      if (existingBySize.has(sid)) {
        psId = existingBySize.get(sid);
        updateSizeQty.run(qty, psId);
      } else {
        try {
          const r = insertSize.run(req.params.id, sid, qty);
          psId = Number(r.lastInsertRowid);
        } catch (e) {
          if (/FOREIGN KEY/.test(e.message)) continue; // ข้าม size ที่ไม่มีอยู่ในตารางแล้ว
          throw e;
        }
      }
      delOtherSbd.run(psId, date);
      upsertSbd.run(psId, date, qty);
    }

    // ลบ size ที่ผู้ใช้เอาออกไป แต่ข้ามตัวที่มีประวัติรับเข้า/จ่ายออก
    const idsToDelete = existing.filter(r => !incomingSizeIds.has(r.size_id)).map(r => r.id);
    if (idsToDelete.length > 0) {
      const placeholders = idsToDelete.map(() => '?').join(',');
      const referenced = db.prepare(`
        SELECT ps.id FROM product_sizes ps
        WHERE ps.product_id = ? AND ps.id IN (${placeholders})
          AND (EXISTS (SELECT 1 FROM stock_in_items si WHERE si.product_size_id = ps.id)
            OR EXISTS (SELECT 1 FROM stock_out_items so WHERE so.product_size_id = ps.id))
      `).all(req.params.id, ...idsToDelete);
      const referencedIds = new Set(referenced.map(r => r.id));
      const deletable = idsToDelete.filter(id => !referencedIds.has(id));
      if (deletable.length > 0) {
        const dp = deletable.map(() => '?').join(',');
        db.prepare(`DELETE FROM product_sizes WHERE product_id = ? AND id IN (${dp})`).run(req.params.id, ...deletable);
      }
    }
  });

  updateProduct();
  db.prepare('INSERT INTO activity_log (type, description) VALUES (?, ?)').run('product', `แก้ไขสินค้า: ${name.trim()}`);
  res.json({ success: true });
});

app.delete('/api/products/:id', (req, res) => {
  const productId = Number(req.params.id);
  try {
    const remove = transaction(() => {
      const product = db.prepare('SELECT id, name FROM products WHERE id = ?').get(productId);
      if (!product) throw new Error('ไม่พบสินค้าที่ต้องการลบ');

      // เก็บ id ของ Size ทั้งหมดของสินค้านี้
      const sizeRows = db.prepare('SELECT id FROM product_sizes WHERE product_id = ?').all(productId);
      const sizeIds = sizeRows.map(r => r.id);

      if (sizeIds.length > 0) {
        const ph = sizeIds.map(() => '?').join(',');
        // ลบประวัติ/ยอดที่อ้างอิง Size ก่อน (ตารางเหล่านี้ไม่ได้ตั้ง ON DELETE CASCADE)
        db.prepare(`DELETE FROM stock_by_date WHERE product_size_id IN (${ph})`).run(...sizeIds);
        db.prepare(`DELETE FROM stock_in_items WHERE product_size_id IN (${ph})`).run(...sizeIds);
        db.prepare(`DELETE FROM stock_out_items WHERE product_size_id IN (${ph})`).run(...sizeIds);
        db.prepare(`DELETE FROM product_sizes WHERE id IN (${ph})`).run(...sizeIds);
      }

      db.prepare('DELETE FROM products WHERE id = ?').run(productId);
      db.prepare('INSERT INTO activity_log (type, description) VALUES (?, ?)').run('product', `ลบสินค้า: ${product.name}`);
      return product.name;
    });

    const name = remove();
    res.json({ success: true, message: `ลบสินค้า "${name}" เรียบร้อยแล้ว` });
  } catch (e) {
    res.status(400).json({ error: e.message || 'เกิดข้อผิดพลาดในการลบสินค้า' });
  }
});

// ---- Stock In (รับเข้าสินค้า) ----
app.post('/api/stock-in', (req, res) => {
  const { items, note } = req.body;
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'กรุณาเพิ่มรายการสินค้า' });
  }

  const date = /^\d{4}-\d{2}-\d{2}$/.test(String(req.body.date || '')) ? String(req.body.date) : todayLocal();

  const insertStockIn = transaction(() => {
    const result = db.prepare('INSERT INTO stock_in (date, note) VALUES (?, ?)').run(date, note || '');
    const stockInId = Number(result.lastInsertRowid);

    const insertItem = db.prepare('INSERT INTO stock_in_items (stock_in_id, product_size_id, quantity) VALUES (?, ?, ?)');
    const getTotalSbd = db.prepare('SELECT COALESCE(SUM(quantity), 0) as qty FROM stock_by_date WHERE product_size_id = ?');
    const upsertSbd = db.prepare(`
      INSERT INTO stock_by_date (product_size_id, date, quantity) VALUES (?, ?, ?)
      ON CONFLICT(product_size_id, date) DO UPDATE SET quantity = excluded.quantity
    `);
    const delOtherSbd = db.prepare('DELETE FROM stock_by_date WHERE product_size_id = ? AND date != ?');
    const updateQuantity = db.prepare('UPDATE product_sizes SET quantity = quantity + ? WHERE id = ?');

    for (const item of items) {
      if (!item.product_size_id || !item.quantity || item.quantity <= 0) continue;
      const qty = Number(item.quantity);
      insertItem.run(stockInId, item.product_size_id, qty);
      updateQuantity.run(qty, item.product_size_id);
      const total = (getTotalSbd.get(item.product_size_id)?.qty || 0) + qty;
      delOtherSbd.run(item.product_size_id, date);
      upsertSbd.run(item.product_size_id, date, total);
    }
    return stockInId;
  });

  try {
    const id = insertStockIn();
    db.prepare('INSERT INTO activity_log (type, description) VALUES (?, ?)').run('stock_in', `รับเข้าสินค้า #${id} (${items.length} รายการ) วันที่ ${date}`);
    res.json({ id, message: 'รับเข้าสินค้าสำเร็จ' });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

app.get('/api/stock-in', (req, res) => {
  const records = db.prepare('SELECT * FROM stock_in ORDER BY date DESC').all();
  const itemsStmt = db.prepare(`
    SELECT sii.*, s.name as size_name, p.name as product_name, p.price, p.description, p.image,
           c.name as category_name
    FROM stock_in_items sii
    JOIN product_sizes ps ON sii.product_size_id = ps.id
    JOIN sizes s ON ps.size_id = s.id
    JOIN products p ON ps.product_id = p.id
    LEFT JOIN categories c ON p.category_id = c.id
    WHERE sii.stock_in_id = ?
  `);
  const list = records.map(r => {
    const items = itemsStmt.all(r.id);
    const totalItems = items.reduce((sum, i) => sum + i.quantity, 0);
    return { ...r, items, totalItems };
  });
  res.json(list);
});

app.delete('/api/stock-in/:id', (req, res) => {
  const del = transaction(() => {
    const record = db.prepare('SELECT * FROM stock_in WHERE id = ?').get(req.params.id);
    if (!record) {
      throw new Error('ไม่พบใบรับเข้าสินค้า');
    }
    const date = String(record.date).slice(0, 10);
    const items = db.prepare('SELECT * FROM stock_in_items WHERE stock_in_id = ?').all(req.params.id);
    const updateQuantity = db.prepare('UPDATE product_sizes SET quantity = MAX(quantity - ?, 0) WHERE id = ?');
    const getTotalSbd = db.prepare('SELECT COALESCE(SUM(quantity), 0) as qty FROM stock_by_date WHERE product_size_id = ?');
    const upsertSbd = db.prepare(`
      INSERT INTO stock_by_date (product_size_id, date, quantity) VALUES (?, ?, ?)
      ON CONFLICT(product_size_id, date) DO UPDATE SET quantity = excluded.quantity
    `);
    const delOtherSbd = db.prepare('DELETE FROM stock_by_date WHERE product_size_id = ? AND date != ?');
    for (const item of items) {
      updateQuantity.run(item.quantity, item.product_size_id);
      const total = Math.max((getTotalSbd.get(item.product_size_id)?.qty || 0) - item.quantity, 0);
      delOtherSbd.run(item.product_size_id, date);
      upsertSbd.run(item.product_size_id, date, total);
    }
    db.prepare('DELETE FROM stock_in WHERE id = ?').run(req.params.id);
  });
  try {
    del();
    res.json({ success: true });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

// ---- Stock Out (จ่ายสินค้าออก) ----
app.post('/api/stock-out', (req, res) => {
  const { items, customer_name, note } = req.body;
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'กรุณาเพิ่มรายการสินค้า' });
  }

  const date = /^\d{4}-\d{2}-\d{2}$/.test(String(req.body.date || '')) ? String(req.body.date) : todayLocal();
  // stock_date = วันที่หักยอดสต๊อกจริง (ถ้าไม่ระบุ = วันที่บันทึกใบ)
  const stockDate = /^\d{4}-\d{2}-\d{2}$/.test(String(req.body.stock_date || '')) ? String(req.body.stock_date) : date;

  const insertStockOut = transaction(() => {
    const result = db.prepare('INSERT INTO stock_out (date, stock_date, customer_name, note) VALUES (?, ?, ?, ?)').run(date, stockDate, customer_name || '', note || '');
    const stockOutId = Number(result.lastInsertRowid);

    const insertItem = db.prepare('INSERT INTO stock_out_items (stock_out_id, product_size_id, quantity) VALUES (?, ?, ?)');
    const getTotal = db.prepare('SELECT COALESCE(SUM(quantity), 0) as qty FROM stock_by_date WHERE product_size_id = ?');
    const getInfo = db.prepare(`
      SELECT p.name as product_name, s.name as size_name
      FROM product_sizes ps
      JOIN products p ON ps.product_id = p.id
      JOIN sizes s ON ps.size_id = s.id
      WHERE ps.id = ?
    `);
    const upsertSbd = db.prepare(`
      INSERT INTO stock_by_date (product_size_id, date, quantity) VALUES (?, ?, ?)
      ON CONFLICT(product_size_id, date) DO UPDATE SET quantity = excluded.quantity
    `);
    const deleteOtherSbd = db.prepare('DELETE FROM stock_by_date WHERE product_size_id = ? AND date != ?');
    const updateSbd = db.prepare(`
      UPDATE stock_by_date SET quantity = MAX(quantity - ?, 0)
      WHERE product_size_id = ? AND date = ?
    `);
    const updateQuantity = db.prepare('UPDATE product_sizes SET quantity = MAX(quantity - ?, 0) WHERE id = ?');

    for (const item of items) {
      if (!item.product_size_id || !item.quantity || item.quantity <= 0) continue;
      const qty = Number(item.quantity);
      const totalRow = getTotal.get(item.product_size_id);
      const totalAvail = totalRow ? totalRow.qty : 0;
      if (totalAvail < qty) {
        const info = getInfo.get(item.product_size_id);
        const name = info ? `${info.product_name} (Size ${info.size_name})` : `สินค้ารหัส ${item.product_size_id}`;
        throw new Error(`ยอดคงเหลือไม่เพียงพอ: ${name} เหลือ ${totalAvail} ชิ้น (ต้องการ ${qty} ชิ้น)`);
      }
      // รวมยอดทั้งหมดเข้ากล่องของวันที่ที่ระบุ (หรือวันที่บันทึก) เพื่อไม่ต้องเลือกวัน
      deleteOtherSbd.run(item.product_size_id, stockDate);
      upsertSbd.run(item.product_size_id, stockDate, totalAvail);
      // หักจากกล่องนั้น
      updateSbd.run(qty, item.product_size_id, stockDate);
      updateQuantity.run(qty, item.product_size_id);
      insertItem.run(stockOutId, item.product_size_id, qty);
    }
    return stockOutId;
  });

  try {
    const id = insertStockOut();
    db.prepare('INSERT INTO activity_log (type, description) VALUES (?, ?)').run('stock_out', `จ่ายสินค้าออก #${id} (${items.length} รายการ) วันที่ ${date}`);
    res.json({ id, message: 'จ่ายสินค้าออกสำเร็จ' });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

app.get('/api/stock-out', (req, res) => {
  const records = db.prepare('SELECT * FROM stock_out ORDER BY date DESC').all();
  const itemsStmt = db.prepare(`
    SELECT soi.*, s.name as size_name, p.name as product_name, p.price, p.description, p.image,
           c.name as category_name
    FROM stock_out_items soi
    JOIN product_sizes ps ON soi.product_size_id = ps.id
    JOIN sizes s ON ps.size_id = s.id
    JOIN products p ON ps.product_id = p.id
    LEFT JOIN categories c ON p.category_id = c.id
    WHERE soi.stock_out_id = ?
  `);
  const list = records.map(r => {
    const items = itemsStmt.all(r.id);
    const totalItems = items.reduce((sum, i) => sum + i.quantity, 0);
    return { ...r, items, totalItems };
  });
  res.json(list);
});

app.delete('/api/stock-out/:id', (req, res) => {
  const del = transaction(() => {
    const record = db.prepare('SELECT * FROM stock_out WHERE id = ?').get(req.params.id);
    if (!record) {
      throw new Error('ไม่พบใบจ่ายสินค้าออก');
    }
    const date = String(record.stock_date || record.date).slice(0, 10);
    const items = db.prepare('SELECT * FROM stock_out_items WHERE stock_out_id = ?').all(req.params.id);
    const updateQuantity = db.prepare('UPDATE product_sizes SET quantity = quantity + ? WHERE id = ?');
    const upsertSbd = db.prepare(`
      INSERT INTO stock_by_date (product_size_id, date, quantity) VALUES (?, ?, ?)
      ON CONFLICT(product_size_id, date) DO UPDATE SET quantity = quantity + excluded.quantity
    `);
    for (const item of items) {
      updateQuantity.run(item.quantity, item.product_size_id);
      upsertSbd.run(item.product_size_id, date, item.quantity);
    }
    db.prepare('DELETE FROM stock_out WHERE id = ?').run(req.params.id);
  });
  try {
    del();
    res.json({ success: true });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

// ---- Inventory (รายงานสินค้าคงเหลือ ตามวันที่) ----
app.get('/api/inventory', (req, res) => {
  const filterCategory = req.query.category || '';
  const filterSize = req.query.size || '';
  const searchTerm = (req.query.search || '').toLowerCase();
  const filterStatus = req.query.status || '';
  const dateParam = /^\d{4}-\d{2}-\d{2}$/.test(String(req.query.date || '')) ? String(req.query.date) : '';

  const query = `
    SELECT sbd.id as stock_id, sbd.date, sbd.quantity,
           p.id as product_id, p.name as product_name, p.price, p.image, p.description,
           c.id as category_id, c.name as category_name,
           s.id as size_id, s.name as size_name, sbd.product_size_id
    FROM stock_by_date sbd
    JOIN product_sizes ps ON sbd.product_size_id = ps.id
    JOIN products p ON ps.product_id = p.id
    JOIN sizes s ON ps.size_id = s.id
    LEFT JOIN categories c ON p.category_id = c.id
    ORDER BY sbd.date DESC, p.name, s.id
  `;
  let rows = db.prepare(query).all();

  if (dateParam) rows = rows.filter(r => r.date === dateParam);
  if (filterCategory) rows = rows.filter(r => String(r.category_id) === String(filterCategory));
  if (filterSize) rows = rows.filter(r => String(r.size_id) === String(filterSize));
  if (searchTerm) rows = rows.filter(r =>
    r.product_name.toLowerCase().includes(searchTerm) ||
    (r.description || '').toLowerCase().includes(searchTerm) ||
    (r.category_name || '').toLowerCase().includes(searchTerm)
  );
  if (filterStatus) {
    if (filterStatus === 'out') rows = rows.filter(r => r.quantity === 0);
    else if (filterStatus === 'low') rows = rows.filter(r => r.quantity > 0 && r.quantity <= 5);
    else if (filterStatus === 'medium') rows = rows.filter(r => r.quantity > 5 && r.quantity <= 10);
    else if (filterStatus === 'ok') rows = rows.filter(r => r.quantity > 10);
  }

  res.json(rows);
});

// ---- Export CSV (พร้อมลิงก์รูปภาพ, รายแถวตามวันที่) ----
app.get('/api/inventory/export', (req, res) => {
  const filterCategory = req.query.category || '';
  const filterSize = req.query.size || '';
  const searchTerm = (req.query.search || '').toLowerCase();
  const filterStatus = req.query.status || '';
  const filterDate = /^\d{4}-\d{2}-\d{2}$/.test(String(req.query.date || '')) ? String(req.query.date) : '';

  const query = `
    SELECT sbd.date, sbd.quantity,
           p.id as product_id, p.name as product_name, p.price, p.image, p.description,
           c.id as category_id, c.name as category_name,
           s.id as size_id, s.name as size_name, sbd.product_size_id
    FROM stock_by_date sbd
    JOIN product_sizes ps ON sbd.product_size_id = ps.id
    JOIN products p ON ps.product_id = p.id
    JOIN sizes s ON ps.size_id = s.id
    LEFT JOIN categories c ON p.category_id = c.id
    ORDER BY sbd.date DESC, p.name, s.id
  `;
  let rows = db.prepare(query).all();

  if (filterDate) rows = rows.filter(r => r.date === filterDate);
  if (filterCategory) rows = rows.filter(r => String(r.category_id) === String(filterCategory));
  if (filterSize) rows = rows.filter(r => String(r.size_id) === String(filterSize));
  if (searchTerm) rows = rows.filter(r =>
    r.product_name.toLowerCase().includes(searchTerm) ||
    (r.description || '').toLowerCase().includes(searchTerm) ||
    (r.category_name || '').toLowerCase().includes(searchTerm)
  );
  if (filterStatus) {
    if (filterStatus === 'out') rows = rows.filter(r => r.quantity === 0);
    else if (filterStatus === 'low') rows = rows.filter(r => r.quantity > 0 && r.quantity <= 5);
    else if (filterStatus === 'medium') rows = rows.filter(r => r.quantity > 5 && r.quantity <= 10);
    else if (filterStatus === 'ok') rows = rows.filter(r => r.quantity > 10);
  }

  const baseUrl = `${req.protocol}://${req.get('host')}`;
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const header = ['ลำดับ', 'วันที่', 'สินค้า', 'ประเภท', 'Size', 'คงเหลือ', 'รายละเอียด', 'รูปภาพ'];
  const dateParam = String(req.query.reportDate || req.query.date || '');
  const dateObj = /^\d{4}-\d{2}-\d{2}$/.test(dateParam)
    ? new Date(dateParam + 'T00:00:00')
    : new Date();
  const reportDateLabel = dateObj.toLocaleDateString('th-TH', { day: 'numeric', month: '2-digit', year: 'numeric' });
  const lines = [`"วันที่รายงาน",${esc(reportDateLabel)}`, header.map(esc).join(',')];
  rows.forEach((r, i) => {
    const imageCell = r.image
      ? `=HYPERLINK("${baseUrl}${r.image}","ดูรูปภาพ")`
      : '';
    lines.push([
      i + 1,
      formatDateDMY(r.date),
      r.product_name,
      r.category_name || '',
      r.size_name,
      r.quantity,
      r.description || '',
      imageCell
    ].map(esc).join(','));
  });

  const csv = '\uFEFF' + lines.join('\r\n');
  const csvPath = path.join(os.tmpdir(), `inventory-report-${Date.now()}.csv`);
  fs.writeFileSync(csvPath, csv, 'utf8');
  res.download(csvPath, 'inventory-report.csv', (err) => {
    fs.rmSync(csvPath, { force: true });
  });
});

// ---- Stock movement history (ประวัติการเข้า-ออก) ----
app.get('/api/stock-history', (req, res) => {
  const stockIn = db.prepare(`
    SELECT sii.id, sii.quantity, 'in' as type, si.date,
           p.name as product_name, s.name as size_name
    FROM stock_in_items sii
    JOIN stock_in si ON sii.stock_in_id = si.id
    JOIN product_sizes ps ON sii.product_size_id = ps.id
    JOIN products p ON ps.product_id = p.id
    JOIN sizes s ON ps.size_id = s.id
  `).all();

  const stockOut = db.prepare(`
    SELECT soi.id, soi.quantity, 'out' as type, so.date,
           p.name as product_name, s.name as size_name
    FROM stock_out_items soi
    JOIN stock_out so ON soi.stock_out_id = so.id
    JOIN product_sizes ps ON soi.product_size_id = ps.id
    JOIN products p ON ps.product_id = p.id
    JOIN sizes s ON ps.size_id = s.id
  `).all();

  const history = [...stockIn, ...stockOut]
    .sort((a, b) => new Date(b.date) - new Date(a.date))
    .slice(0, 50);

  res.json(history);
});

// ---- Dashboard ----
app.get('/api/dashboard', (req, res) => {
  const totalProducts = db.prepare('SELECT COUNT(*) as count FROM products').get().count;
  const totalCategories = db.prepare('SELECT COUNT(*) as count FROM categories').get().count;
  const totalSizes = db.prepare('SELECT COUNT(*) as count FROM product_sizes').get().count;
  const totalStock = db.prepare('SELECT COALESCE(SUM(quantity), 0) as total FROM product_sizes').get().total;
  const totalStockValue = db.prepare(`
    SELECT COALESCE(SUM(ps.quantity * p.price), 0) as total
    FROM product_sizes ps
    JOIN products p ON ps.product_id = p.id
  `).get().total;

  const lowStock = db.prepare(`
    SELECT p.name as product_name, s.name as size_name, ps.quantity, ps.id as product_size_id, p.image
    FROM product_sizes ps
    JOIN products p ON ps.product_id = p.id
    JOIN sizes s ON ps.size_id = s.id
    WHERE ps.quantity <= 5
    ORDER BY ps.quantity ASC
    LIMIT 10
  `).all();

  const recentStockIn = db.prepare('SELECT * FROM stock_in ORDER BY date DESC LIMIT 5').all();
  const recentStockOut = db.prepare('SELECT * FROM stock_out ORDER BY date DESC LIMIT 5').all();

  const todayStockIn = db.prepare("SELECT COUNT(*) as count FROM stock_in WHERE date(date) = date('now', 'localtime')").get().count;
  const todayStockOut = db.prepare("SELECT COUNT(*) as count FROM stock_out WHERE date(date) = date('now', 'localtime')").get().count;

  // ---- Chart data: 7 วันล่าสุด (รับเข้า / จ่ายออก) ----
  const dayLabels = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    dayLabels.push({
      key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`,
      label: d.toLocaleDateString('th-TH', { weekday: 'short', day: 'numeric', month: 'short' })
    });
  }

  const dailyRows = db.prepare(`
    SELECT strftime('%Y-%m-%d', a.date, 'localtime') as day, a.type, SUM(a.quantity) as qty
    FROM (
      SELECT si.date as date, sii.quantity as quantity, 'in' as type
      FROM stock_in si JOIN stock_in_items sii ON sii.stock_in_id = si.id
      UNION ALL
      SELECT so.date, soi.quantity, 'out'
      FROM stock_out so JOIN stock_out_items soi ON soi.stock_out_id = so.id
    ) a
    WHERE a.date >= date('now', 'localtime', '-6 days')
    GROUP BY day, a.type
  `).all();

  const dailyMap = {};
  dailyRows.forEach(r => {
    if (!dailyMap[r.day]) dailyMap[r.day] = { stockIn: 0, stockOut: 0 };
    if (r.type === 'in') dailyMap[r.day].stockIn = r.qty;
    else dailyMap[r.day].stockOut = r.qty;
  });

  const chart7 = dayLabels.map(d => ({
    label: d.label,
    stockIn: dailyMap[d.key]?.stockIn || 0,
    stockOut: dailyMap[d.key]?.stockOut || 0
  }));

  const totalStockInQty = db.prepare('SELECT COALESCE(SUM(quantity),0) as total FROM stock_in_items').get().total;
  const totalStockOutQty = db.prepare('SELECT COALESCE(SUM(quantity),0) as total FROM stock_out_items').get().total;

  res.json({
    totalProducts,
    totalCategories,
    totalSizes,
    totalStock,
    totalStockValue,
    lowStock,
    recentStockIn,
    recentStockOut,
    todayStockIn,
    todayStockOut,
    chart7,
    totalStockInQty,
    totalStockOutQty
  });
});

// ---- Chart (กราฟแท่ง เลือกช่วงวันที่ได้) ----
app.get('/api/chart', (req, res) => {
  let from = req.query.from;
  let to = req.query.to;

  const isValid = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(new Date(s + 'T00:00:00').getTime());
  if (!isValid(from) || !isValid(to)) {
    const fmt = (x) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
    to = fmt(new Date());
    const start = new Date();
    start.setDate(start.getDate() - 6);
    from = fmt(start);
  }
  if (from > to) [from, to] = [to, from];

  const dayLabels = [];
  for (let d = new Date(from + 'T00:00:00'); d <= new Date(to + 'T00:00:00'); d.setDate(d.getDate() + 1)) {
    dayLabels.push({
      key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`,
      label: d.toLocaleDateString('th-TH', { weekday: 'short', day: 'numeric', month: 'short' })
    });
  }

  const dailyRows = db.prepare(`
    SELECT strftime('%Y-%m-%d', a.date, 'localtime') as day, a.type, SUM(a.quantity) as qty
    FROM (
      SELECT si.date as date, sii.quantity as quantity, 'in' as type
      FROM stock_in si JOIN stock_in_items sii ON sii.stock_in_id = si.id
      UNION ALL
      SELECT so.date, soi.quantity, 'out'
      FROM stock_out so JOIN stock_out_items soi ON soi.stock_out_id = so.id
    ) a
    WHERE strftime('%Y-%m-%d', a.date, 'localtime') BETWEEN ? AND ?
    GROUP BY day, a.type
  `).all(from, to);

  const dailyMap = {};
  dailyRows.forEach(r => {
    if (!dailyMap[r.day]) dailyMap[r.day] = { stockIn: 0, stockOut: 0 };
    if (r.type === 'in') dailyMap[r.day].stockIn = r.qty;
    else dailyMap[r.day].stockOut = r.qty;
  });

  const chart = dayLabels.map(d => ({
    label: d.label,
    stockIn: dailyMap[d.key]?.stockIn || 0,
    stockOut: dailyMap[d.key]?.stockOut || 0
  }));

  const totalIn = db.prepare(`
    SELECT COALESCE(SUM(sii.quantity),0) as total
    FROM stock_in_items sii JOIN stock_in si ON sii.stock_in_id = si.id
    WHERE strftime('%Y-%m-%d', si.date, 'localtime') BETWEEN ? AND ?
  `).get(from, to).total;

  const totalOut = db.prepare(`
    SELECT COALESCE(SUM(soi.quantity),0) as total
    FROM stock_out_items soi JOIN stock_out so ON soi.stock_out_id = so.id
    WHERE strftime('%Y-%m-%d', so.date, 'localtime') BETWEEN ? AND ?
  `).get(from, to).total;

  const totalRemaining = db.prepare('SELECT COALESCE(SUM(quantity),0) as total FROM product_sizes').get().total;

  res.json({ chart, totalIn, totalOut, totalRemaining });
});

// ---- Activity Log ----
app.get('/api/activity', (req, res) => {
  const logs = db.prepare('SELECT * FROM activity_log ORDER BY date DESC LIMIT 20').all();
  res.json(logs);
});

// Serve frontend static files in production
const frontendDist = path.join(__dirname, '../frontend/dist');
const expressStatic = require('express').static;
if (fs.existsSync(frontendDist)) {
  app.use(expressStatic(frontendDist));
  app.get('*', (req, res) => {
    res.sendFile(path.join(frontendDist, 'index.html'));
  });
}

// โค้ด error กลาง ท้ายสุด: จับทุก error หลัง routes แล้ว log ลงไฟล์
app.use((err, req, res, next) => {
  try {
    fs.appendFileSync(path.join(__dirname, 'errors.log'), `[${new Date().toISOString()}] ${req.method} ${req.originalUrl}\n${err.stack || err.message}\n---\n`);
  } catch (e) {}
  res.status(500).json({ error: 'เกิดข้อผิดพลาดภายในเซิร์ฟเวอร์' });
});

app.listen(PORT, () => {
  console.log('====================================');
  console.log('  ระบบจัดการสินค้า - Backend API');
  console.log(`  รันอยู่ที่: http://localhost:${PORT}`);
  console.log('====================================');
});