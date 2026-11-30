const path = require('path');
const { DatabaseSync } = require('node:sqlite');

const db = new DatabaseSync(path.join(__dirname, 'stock.db'));

db.exec('PRAGMA journal_mode = WAL');
db.exec('PRAGMA foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS categories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE
  );

  CREATE TABLE IF NOT EXISTS sizes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE
  );

  CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    category_id INTEGER,
    price REAL DEFAULT 0,
    description TEXT,
    image TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (category_id) REFERENCES categories(id)
  );

  CREATE TABLE IF NOT EXISTS product_sizes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    product_id INTEGER NOT NULL,
    size_id INTEGER NOT NULL,
    quantity INTEGER DEFAULT 0,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
    FOREIGN KEY (size_id) REFERENCES sizes(id)
  );

  CREATE TABLE IF NOT EXISTS stock_by_date (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    product_size_id INTEGER NOT NULL,
    date TEXT NOT NULL,
    quantity INTEGER DEFAULT 0,
    UNIQUE(product_size_id, date),
    FOREIGN KEY (product_size_id) REFERENCES product_sizes(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS stock_in (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    date DATETIME DEFAULT CURRENT_TIMESTAMP,
    note TEXT
  );

  CREATE TABLE IF NOT EXISTS stock_in_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    stock_in_id INTEGER NOT NULL,
    product_size_id INTEGER NOT NULL,
    quantity INTEGER NOT NULL,
    FOREIGN KEY (stock_in_id) REFERENCES stock_in(id) ON DELETE CASCADE,
    FOREIGN KEY (product_size_id) REFERENCES product_sizes(id)
  );

  CREATE TABLE IF NOT EXISTS stock_out (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    date DATETIME DEFAULT CURRENT_TIMESTAMP,
    customer_name TEXT,
    note TEXT
  );

  CREATE TABLE IF NOT EXISTS stock_out_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    stock_out_id INTEGER NOT NULL,
    product_size_id INTEGER NOT NULL,
    quantity INTEGER NOT NULL,
    FOREIGN KEY (stock_out_id) REFERENCES stock_out(id) ON DELETE CASCADE,
    FOREIGN KEY (product_size_id) REFERENCES product_sizes(id)
  );

  CREATE TABLE IF NOT EXISTS activity_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    type TEXT NOT NULL,
    description TEXT,
    date DATETIME DEFAULT CURRENT_TIMESTAMP
  );
`);

function transaction(fn) {
  return (...args) => {
    db.exec('BEGIN');
    let result;
    try {
      result = fn(...args);
      db.exec('COMMIT');
      return result;
    } catch (e) {
      db.exec('ROLLBACK');
      throw e;
    }
  };
}

// Migration: เพิ่มคอลัมน์ image ให้ตาราง products (สำหรับ database ที่สร้างไว้ก่อนหน้านี้)
try {
  const cols = db.prepare('PRAGMA table_info(products)').all();
  if (!cols.some(c => c.name === 'image')) {
    db.exec('ALTER TABLE products ADD COLUMN image TEXT');
    console.log('Migration: เพิ่มคอลัมน์ image ให้ตาราง products เรียบร้อย');
  }
} catch (e) {
  // ตาราง products ยังไม่มี - จะถูกสร้างในรอบถัดไป
}

// Migration: เพิ่มคอลัมน์ stock_date ให้ตาราง stock_out
// (วันที่หักยอดสต๊อกจริง; ตั้งให้เท่ากับวันที่เดิมของใบเก่าก่อน)
try {
  const soCols = db.prepare('PRAGMA table_info(stock_out)').all();
  if (!soCols.some(c => c.name === 'stock_date')) {
    db.exec('ALTER TABLE stock_out ADD COLUMN stock_date TEXT');
    db.exec("UPDATE stock_out SET stock_date = substr(date, 1, 10) WHERE stock_date IS NULL OR stock_date = ''");
    console.log('Migration: เพิ่มคอลัมน์ stock_date ให้ตาราง stock_out เรียบร้อย');
  }
} catch (e) {
  console.error('Migration stock_date ล้มเหลว:', e.message);
}

// Migration: seed ยอดเดิม (ทั้งหมด) ของ product_sizes เข้า stock_by_date วันที่วันนี้
// (เฉพาะสินค้า/Size ที่มีจำนวน และยังไม่มีแถวใน stock_by_date)
try {
  const today = (() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  })();

  const missing = db.prepare(`
    SELECT ps.id, ps.quantity FROM product_sizes ps
    WHERE ps.quantity != 0
      AND NOT EXISTS (SELECT 1 FROM stock_by_date sbd WHERE sbd.product_size_id = ps.id)
  `).all();

  if (missing.length > 0) {
    db.exec('BEGIN');
    try {
      const ins = db.prepare('INSERT INTO stock_by_date (product_size_id, date, quantity) VALUES (?, ?, ?)');
      for (const r of missing) ins.run(r.id, today, r.quantity);
      db.exec('COMMIT');
      console.log(`Migration: คัดยอดเดิม ${missing.length} สินค้า/Size เข้า stock_by_date (วันที่ ${today})`);
    } catch (e) {
      db.exec('ROLLBACK');
      console.error('Migration stock_by_date ล้มเหลว:', e.message);
    }
  }
} catch (e) {}

module.exports = { db, transaction };