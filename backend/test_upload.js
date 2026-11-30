const fs = require('fs');
const path = require('path');

// สร้างไฟล์รูปทดสอบ (PNG ขนาดเล็ก 1x1)
const pngBase64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const imgPath = path.join(__dirname, 'test-image.png');
fs.writeFileSync(imgPath, Buffer.from(pngBase64, 'base64'));

async function main() {
  // 1. อัปโหลดรูป
  const fd = new FormData();
  fd.append('image', new Blob([fs.readFileSync(imgPath)], { type: 'image/png' }), 'shirt.png');
  const upRes = await fetch('http://localhost:5000/api/upload', { method: 'POST', body: fd });
  const upData = await upRes.json();
  console.log('1. Upload:', upRes.status, JSON.stringify(upData));

  const imageUrl = upData.url;

  // 2. สร้างสินค้าพร้อมรูป
  const productRes = await fetch('http://localhost:5000/api/products', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'เสื้อทดสอบรูปภาพ', category_id: 1, price: 500,
      description: 'ทดสอบอัปโหลด', image: imageUrl,
      sizes: [{ size_id: 1, quantity: 10 }]
    })
  });
  console.log('2. Create product:', productRes.status, JSON.stringify(await productRes.json()));

  // 3. ตรวจว่า fetch รูปได้ไหม
  const imgCheck = await fetch('http://localhost:5000' + imageUrl);
  console.log('3. Image served:', imgCheck.status, imgCheck.headers.get('content-type'));

  // 4. ตรวจสินค้าที่สร้างว่ามี image
  const products = await (await fetch('http://localhost:5000/api/products')).json();
  const p = products.find(p => p.name === 'เสื้อทดสอบรูปภาพ');
  console.log('4. Product image field:', p ? JSON.stringify({ name: p.name, image: p.image }) : 'NOT FOUND');

  fs.unlinkSync(imgPath);
  process.exit(0);
}

main();