import React, { useState, useEffect } from 'react'
import api from '../api'

function Products() {
  const [products, setProducts] = useState([])
  const [categories, setCategories] = useState([])
  const [sizes, setSizes] = useState([])

  const [showModal, setShowModal] = useState(false)
  const [editingProduct, setEditingProduct] = useState(null)
  const [stockDates, setStockDates] = useState([])
  const [form, setForm] = useState({
    name: '',
    category_id: '',
    price: '',
    description: '',
    image: '',
    date: '',
    sizes: []
  })
  const [imageFile, setImageFile] = useState(null)
  const [imagePreview, setImagePreview] = useState('')
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [loading, setLoading] = useState(false)
  const [filterCategory, setFilterCategory] = useState('')
  const [searchTerm, setSearchTerm] = useState('')

  const [showCatModal, setShowCatModal] = useState(false)
  const [newCatName, setNewCatName] = useState('')
  const [editingCatId, setEditingCatId] = useState(null)
  const [editingCatName, setEditingCatName] = useState('')

  const todayStr = () => {
    const d = new Date()
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  }

  useEffect(() => {
    loadData()
    const onFocus = () => loadData()
    window.addEventListener('focus', onFocus)
    return () => window.removeEventListener('focus', onFocus)
  }, [])

  const loadData = async () => {
    try {
      const [prodRes, catRes, sizeRes] = await Promise.all([
        api.get('/products'),
        api.get('/categories'),
        api.get('/sizes')
      ])
      setProducts(prodRes.data)
      setCategories(catRes.data)
      setSizes(sizeRes.data)
    } catch (e) {
      console.error(e)
    }
  }

  const loadProducts = async () => {
    try {
      const res = await api.get('/products')
      setProducts(res.data)
    } catch (e) {
      console.error(e)
    }
  }

  const openAddModal = () => {
    setEditingProduct(null)
    setStockDates([])
    setForm({
      name: '',
      category_id: '',
      price: '',
      description: '',
      image: '',
      date: todayStr(),
      sizes: []
    })
    setImageFile(null)
    setImagePreview('')
    setError('')
    setShowModal(true)
  }

  const openEditModal = async (product) => {
    setEditingProduct(product)
    try {
      const res = await api.get(`/products/${product.id}`)
      setForm({
        name: res.data.name,
        category_id: res.data.category_id || '',
        price: res.data.price || '',
        description: res.data.description || '',
        image: res.data.image || '',
        date: todayStr(),
        sizes: (res.data.sizes || []).map(s => ({ size_id: s.size_id, quantity: s.quantity }))
      })
      setStockDates(res.data.stock_dates || [])
      setImageFile(null)
      setImagePreview(res.data.image || '')
    } catch (e) {
      console.error(e)
    }
    setError('')
    setShowModal(true)
  }

  const handleStockDate = async (value) => {
    setForm({ ...form, date: value })
    if (editingProduct && value) {
      try {
        const res = await api.get(`/products/${editingProduct.id}`)
        setForm({
          ...form,
          date: value,
          sizes: (res.data.sizes || []).map(s => ({ size_id: s.size_id, quantity: s.quantity }))
        })
        setStockDates(res.data.stock_dates || [])
      } catch (e) {
        console.error(e)
      }
    }
  }

  const handleFormChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value })
  }

  const addSizeToForm = () => {
    setForm({ ...form, sizes: [...form.sizes, { size_id: '', quantity: 0 }] })
  }

  const updateSizeInForm = (index, field, value) => {
    const newSizes = [...form.sizes]
    newSizes[index][field] = field === 'quantity' ? Number(value) : value
    setForm({ ...form, sizes: newSizes })
  }

  const removeSizeFromForm = (index) => {
    const newSizes = form.sizes.filter((_, i) => i !== index)
    setForm({ ...form, sizes: newSizes })
  }

  const submitForm = async (e) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    try {
      let imageUrl = form.image || ''
      if (imageFile) {
        const fd = new FormData()
        fd.append('image', imageFile)
        try {
          const upRes = await api.post('/upload', fd, {
            headers: { 'Content-Type': 'multipart/form-data' }
          })
          imageUrl = upRes.data.url
        } catch (upErr) {
          setError(upErr.response?.data?.error || 'อัปโหลดรูปภาพไม่สำเร็จ')
          setLoading(false)
          return
        }
      }
      const payload = {
        ...form,
        image: imageUrl,
        price: Number(form.price) || 0,
        date: form.date || todayStr(),
        category_id: form.category_id ? Number(form.category_id) : null,
        sizes: form.sizes
          .filter(s => s.size_id)
          .map(s => ({ size_id: Number(s.size_id), quantity: Number(s.quantity) || 0 }))
      }
      if (editingProduct) {
        await api.put(`/products/${editingProduct.id}`, payload)
        setSuccess('แก้ไขสินค้าสำเร็จ')
      } else {
        await api.post('/products', payload)
        setSuccess('เพิ่มสินค้าสำเร็จ')
      }
      setShowModal(false)
      loadData()
      setTimeout(() => setSuccess(''), 2000)
    } catch (err) {
      setError(err.response?.data?.error || 'เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง')
    } finally {
      setLoading(false)
    }
  }

  const handleImageSelect = (e) => {
    const file = e.target.files[0]
    if (!file) return
    if (!file.type.startsWith('image/')) {
      setError('กรุณาเลือกไฟล์รูปภาพเท่านั้น')
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('รูปภาพต้องไม่เกิน 5MB')
      return
    }
    setImageFile(file)
    setForm({ ...form, image: '' })
    const reader = new FileReader()
    reader.onload = () => setImagePreview(reader.result)
    reader.readAsDataURL(file)
  }

  const deleteProduct = async (product) => {
    if (!window.confirm(`ต้องการลบสินค้า "${product.name}" ใช่หรือไม่?`)) return
    try {
      await api.delete(`/products/${product.id}`)
      loadData()
      setSuccess('ลบสินค้าสำเร็จ')
      setTimeout(() => setSuccess(''), 2000)
    } catch (err) {
      setError(err.response?.data?.error || 'เกิดข้อผิดพลาด')
    }
  }

  const filteredProducts = products.filter(p => {
    if (filterCategory && String(p.category_id) !== String(filterCategory)) return false
    if (searchTerm) {
      const q = searchTerm.toLowerCase()
      const match =
        p.name.toLowerCase().includes(q) ||
        (p.description || '').toLowerCase().includes(q)
      if (!match) return false
    }
    return true
  })

  const getTotalStock = (productId) => {
    const p = products.find(x => x.id === productId)
    if (!p) return 0
    if (p.total_stock !== undefined && p.total_stock !== null) return Number(p.total_stock)
    if (Array.isArray(p.sizes)) {
      return p.sizes.reduce((sum, s) => sum + (Number(s.quantity) || 0), 0)
    }
    return 0
  }

  return (
    <div>
      <div className="mb-4 d-flex justify-content-between align-items-start flex-wrap gap-2">
        <div>
          <h1 className="page-title">จัดการสินค้า</h1>
          <p className="page-subtitle">เพิ่ม แก้ไข ลบสินค้า และกำหนดขนาดสินค้า</p>
        </div>
        <div className="d-flex gap-2 flex-wrap">
          <button className="btn btn-outline-secondary text-nowrap" onClick={loadData} title="รีเฟรชข้อมูล">
            <i className="bi bi-arrow-clockwise"></i>
          </button>
          <div className="input-group" style={{ minWidth: '200px', flex: '1 1 220px' }}>
            <span className="input-group-text"><i className="bi bi-search"></i></span>
            <input
              type="text"
              className="form-control"
              placeholder="ค้นหาสินค้า/รายละเอียด..."
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
            />
            {searchTerm && (
              <button className="btn btn-outline-secondary" onClick={() => setSearchTerm('')}>
                <i className="bi bi-x-lg"></i>
              </button>
            )}
          </div>
          <select
            className="form-select"
            style={{ maxWidth: '180px' }}
            value={filterCategory}
            onChange={e => setFilterCategory(e.target.value)}
          >
            <option value="">ทุกประเภท</option>
            {categories.map(c => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
          <button className="btn btn-outline-info text-nowrap" onClick={() => setShowCatModal(true)} title="จัดการประเภทสินค้า">
            <i className="bi bi-tags me-1"></i>
            ประเภท
          </button>
          <button className="btn btn-primary text-nowrap" onClick={openAddModal}>
            <i className="bi bi-plus-lg me-1"></i>
            เพิ่มสินค้า
          </button>
        </div>
      </div>

      {error && <div className="alert alert-danger py-2">{error}</div>}
      {success && <div className="alert alert-success py-2">{success}</div>}

      <div className="card">
        <div className="card-body">
          {/* Desktop table */}
          <div className="table-responsive desktop-only">
            <table className="table table-hover align-middle">
              <thead>
                <tr>
                  <th>สินค้า</th>
                  <th>ประเภท</th>
                  <th>Size</th>
                  <th className="text-center">คงเหลือ</th>
                  <th className="text-end">จัดการ</th>
                </tr>
              </thead>
              <tbody>
                {filteredProducts.map(product => (
                  <tr key={product.id}>
                    <td>
                      <div className="d-flex align-items-center gap-2">
                        {product.image ? (
                          <img src={product.image} alt={product.name} style={{ width: '40px', height: '40px', objectFit: 'cover', borderRadius: '6px' }} />
                        ) : (
                          <div className="d-flex align-items-center justify-content-center text-secondary" style={{ width: '40px', height: '40px', borderRadius: '6px', background: '#f1f3f5' }}>
                            <i className="bi bi-image"></i>
                          </div>
                        )}
                        <div>
                          <div className="fw-semibold">{product.name}</div>
                          <small className="text-secondary">{product.description || ''}</small>
                        </div>
                      </div>
                    </td>
                    <td>
                      {product.category_name
                        ? <span className="badge bg-info bg-opacity-10 text-info">{product.category_name}</span>
                        : <span className="text-secondary">—</span>}
                    </td>
                    <td>
                      <ProductSizesBadges productId={product.id} />
                    </td>
                    <td className="text-center">
                      <span className={getTotalStock(product.id) <= 5 && getTotalStock(product.id) > 0 ? 'text-danger fw-bold' : 'fw-bold'}>
                        {getTotalStock(product.id)}
                      </span>
                    </td>
                    <td className="text-end text-nowrap">
                      <button className="btn btn-sm btn-outline-primary me-1" onClick={() => openEditModal(product)}>
                        <i className="bi bi-pencil"></i>
                      </button>
                      <button className="btn btn-sm btn-outline-danger" onClick={() => deleteProduct(product)}>
                        <i className="bi bi-trash"></i>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile cards */}
          <div className="mobile-only">
            {filteredProducts.length === 0 && (
              <div className="text-center text-secondary py-4">
                <i className="bi bi-inbox fs-3 d-block mb-2"></i>
                ยังไม่มีสินค้า
              </div>
            )}
            {filteredProducts.map(product => (
              <div className="card mb-2 border" key={product.id}>
                <div className="card-body py-2">
                  <div className="d-flex gap-3">
                    {product.image ? (
                      <img src={product.image} alt={product.name} style={{ width: '60px', height: '60px', objectFit: 'cover', borderRadius: '8px' }} />
                    ) : (
                      <div className="d-flex align-items-center justify-content-center text-secondary" style={{ width: '60px', height: '60px', borderRadius: '8px', background: '#f1f3f5', flexShrink: 0 }}>
                        <i className="bi bi-image fs-4"></i>
                      </div>
                    )}
                    <div className="flex-grow-1">
                      <div className="d-flex justify-content-between align-items-start">
                        <div>
                          <div className="fw-bold">{product.name}</div>
                          {product.category_name && (
                            <span className="badge bg-info bg-opacity-10 text-info mt-1">{product.category_name}</span>
                          )}
                        </div>
                        <div className="text-end">
                          <div className={`fs-5 fw-bold ${getTotalStock(product.id) <= 5 ? 'text-danger' : ''}`}>
                            {getTotalStock(product.id)}
                          </div>
                          <small className="text-secondary">คงเหลือ</small>
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="mt-2">
                    <ProductSizesBadges productId={product.id} />
                  </div>
                  <div className="d-flex gap-2 mt-2 pt-2 border-top">
                    <button className="btn btn-sm btn-outline-primary flex-grow-1" onClick={() => openEditModal(product)}>
                      <i className="bi bi-pencil me-1"></i>แก้ไข
                    </button>
                    <button className="btn btn-sm btn-outline-danger flex-grow-1" onClick={() => deleteProduct(product)}>
                      <i className="bi bi-trash me-1"></i>ลบ
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {products.length === 0 && (
            <div className="d-none">
              {/* empty state for desktop */}
            </div>
          )}
        </div>
      </div>

      {/* Add/Edit Product Modal */}
      {showModal && (
        <div className="modal fade show d-block" tabIndex="-1" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
          <div className="modal-dialog modal-lg modal-dialog-centered modal-dialog-scrollable">
            <div className="modal-content">
              <div className="modal-header">
                <h5 className="modal-title">
                  <i className={`bi ${editingProduct ? 'bi-pencil-square' : 'bi-plus-circle'} me-2`}></i>
                  {editingProduct ? 'แก้ไขสินค้า' : 'เพิ่มสินค้าใหม่'}
                </h5>
                <button type="button" className="btn-close" onClick={() => setShowModal(false)}></button>
              </div>
              <form onSubmit={submitForm}>
                <div className="modal-body">
                  {error && <div className="alert alert-danger py-2">{error}</div>}
                  {/* Image upload */}
                  <div className="text-center mb-3">
                    <div
                      className="border rounded-3 d-flex align-items-center justify-content-center mx-auto mb-2"
                      style={{ width: '160px', height: '160px', overflow: 'hidden', cursor: 'pointer', background: '#f8f9fa' }}
                      onClick={() => document.getElementById('productImageInput').click()}
                    >
                      {imagePreview ? (
                        <img src={imagePreview} alt="สินค้า" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      ) : (
                        <div className="text-secondary text-center">
                          <i className="bi bi-image fs-2 d-block mb-1"></i>
                          <small>คลิกเพื่อเลือกรูป</small>
                        </div>
                      )}
                    </div>
                    <input
                      type="file"
                      id="productImageInput"
                      accept="image/*"
                      className="d-none"
                      onChange={handleImageSelect}
                    />
                    <div className="d-flex justify-content-center gap-2">
                      <button type="button" className="btn btn-sm btn-outline-primary" onClick={() => document.getElementById('productImageInput').click()}>
                        <i className="bi bi-upload me-1"></i>{imagePreview ? 'เปลี่ยนรูป' : 'เลือกรูปภาพ'}
                      </button>
                      {imagePreview && (
                        <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => {
                          setImageFile(null)
                          setImagePreview('')
                          setForm({ ...form, image: '' })
                        }}>
                          <i className="bi bi-trash me-1"></i>ลบรูป
                        </button>
                      )}
                    </div>
                    <small className="text-secondary d-block mt-1">รองรับ JPG, PNG, GIF, WebP (ไม่เกิน 5MB)</small>
                  </div>

                  <div className="row g-3">
                    <div className="col-md-8">
                      <label className="form-label fw-semibold">ชื่อสินค้า <span className="text-danger">*</span></label>
                      <input
                        type="text"
                        className="form-control"
                        name="name"
                        value={form.name}
                        onChange={handleFormChange}
                        placeholder="เช่น เสื้อฟุตบอลแบบทีม, กางเกงวอร์ม..."
                        required
                      />
                    </div>
                    <div className="col-md-4">
                      <label className="form-label fw-semibold">ประเภทสินค้า</label>
                      <select
                        className="form-select"
                        name="category_id"
                        value={form.category_id}
                        onChange={handleFormChange}
                      >
                        <option value="">— ไม่มีประเภท —</option>
                        {categories.map(c => (
                          <option key={c.id} value={c.id}>{c.name}</option>
                        ))}
                      </select>
                    </div>
                    <div className="col-md-8">
                      <label className="form-label fw-semibold">รายละเอียด</label>
                      <input
                        type="text"
                        className="form-control"
                        name="description"
                        value={form.description}
                        onChange={handleFormChange}
                        placeholder="รายละเอียดเพิ่มเติม (ไม่บังคับ)"
                      />
                    </div>
                  </div>

                  <hr />

                  <div className="row g-2 align-items-end mb-2">
                    <div className="col-md-4">
                      <label className="form-label fw-semibold mb-1">วันที่ของยอดนี้ <span className="text-danger">*</span></label>
                      <input
                        type="date"
                        className="form-control"
                        value={form.date || ''}
                        onChange={e => handleStockDate(e.target.value)}
                        required
                      />
                    </div>
                    {editingProduct && stockDates.length > 0 && (
                      <div className="col-md-8 d-flex align-items-center flex-wrap gap-1">
                        <span className="text-secondary small me-1">วันในระบบ:</span>
                        {stockDates.map(d => (
                          <button
                            type="button"
                            key={d}
                            className={`btn btn-sm ${form.date === d ? 'btn-primary' : 'btn-outline-secondary'}`}
                            onClick={() => handleStockDate(d)}
                          >
                            {new Date(d + 'T00:00:00').toLocaleDateString('th-TH')}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
                    <label className="form-label fw-semibold mb-0">
                      ขนาดสินค้า (Size) และจำนวนคงเหลือของวันที่
                    </label>
                    <div className="d-flex align-items-center gap-2">
                      <button type="button" className="btn btn-sm btn-outline-primary text-nowrap" onClick={addSizeToForm}>
                        <i className="bi bi-plus-lg me-1"></i>เพิ่ม Size
                      </button>
                      <button type="button" className="btn btn-sm btn-outline-danger text-nowrap" onClick={() => setShowModal(false)}>
                        ยกเลิก
                      </button>
                      <button type="submit" className="btn btn-sm btn-primary text-nowrap" disabled={loading}>
                        {loading ? (
                          <><span className="spinner-border spinner-border-sm me-1"></span>กำลังบันทึก...</>
                        ) : (
                          <><i className="bi bi-check-lg me-1"></i>บันทึก</>
                        )}
                      </button>
                    </div>
                  </div>

                  {form.sizes.length === 0 ? (
                    <div className="text-center text-secondary py-3 border rounded bg-light">
                      <i className="bi bi-rulers d-block mb-2 fs-4"></i>
                      ยังไม่ได้เพิ่ม Size คลิก "เพิ่ม Size" เพื่อกำหนด
                    </div>
                  ) : (
                    <div className="size-editor-scroll">
                      {form.sizes.map((sizeItem, index) => (
                        <div className="d-flex align-items-center gap-2 mb-2" key={index}>
                          <select
                            className="form-select flex-grow-1"
                            value={sizeItem.size_id}
                            onChange={e => updateSizeInForm(index, 'size_id', e.target.value)}
                          >
                            <option value="">เลือกขนาด...</option>
                            {sizes.map(s => (
                              <option key={s.id} value={s.id}>{s.name}</option>
                            ))}
                          </select>
                          <input
                            type="number"
                            className="form-control"
                            style={{ maxWidth: '100px' }}
                            min="0"
                            value={sizeItem.quantity}
                            onChange={e => updateSizeInForm(index, 'quantity', e.target.value)}
                            placeholder="จำนวน"
                          />
                          <button
                            type="button"
                            className="btn btn-outline-danger btn-sm"
                            onClick={() => removeSizeFromForm(index)}
                          >
                            <i className="bi bi-x-lg"></i>
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Category Management Modal */}
      {showCatModal && (
        <div className="modal fade show d-block" tabIndex="-1" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content">
              <div className="modal-header">
                <h5 className="modal-title">
                  <i className="bi bi-tags me-2"></i>
                  จัดการประเภทสินค้า
                </h5>
                <button type="button" className="btn-close" onClick={() => setShowCatModal(false)}></button>
              </div>
              <div className="modal-body">
                <div className="d-flex gap-2 mb-3">
                  <input
                    type="text"
                    className="form-control"
                    placeholder="ชื่อประเภทใหม่ (เช่น เสื้อ, กางเกง, ชุด)"
                    value={newCatName}
                    onChange={e => setNewCatName(e.target.value)}
                    onKeyDown={e => {
                      if (e.key === 'Enter') {
                        e.preventDefault()
                        document.getElementById('btnAddCat').click()
                      }
                    }}
                  />
                  <button
                    id="btnAddCat"
                    className="btn btn-primary text-nowrap"
                    onClick={async () => {
                      if (!newCatName.trim()) return
                      try {
                        await api.post('/categories', { name: newCatName })
                        setNewCatName('')
                        loadData()
                      } catch (err) {
                        alert(err.response?.data?.error || 'เกิดข้อผิดพลาด')
                      }
                    }}
                  >
                    <i className="bi bi-plus-lg"></i>
                  </button>
                </div>
                <div className="list-group">
                  {categories.length === 0 && (
                    <div className="text-center text-secondary py-3">
                      ยังไม่มีประเภทสินค้า
                    </div>
                  )}
                  {categories.map(cat => (
                    <div className="list-group-item d-flex justify-content-between align-items-center" key={cat.id}>
                      {editingCatId === cat.id ? (
                        <div className="d-flex gap-2 flex-grow-1">
                          <input
                            type="text"
                            className="form-control form-control-sm"
                            value={editingCatName}
                            onChange={e => setEditingCatName(e.target.value)}
                            autoFocus
                            onKeyDown={e => {
                              if (e.key === 'Enter') {
                                document.getElementById(`saveCat-${cat.id}`).click()
                              }
                            }}
                          />
                          <button
                            id={`saveCat-${cat.id}`}
                            className="btn btn-sm btn-success"
                            onClick={async () => {
                              if (!editingCatName.trim()) return
                              try {
                                await api.put(`/categories/${cat.id}`, { name: editingCatName })
                                setEditingCatId(null)
                                loadData()
                              } catch (err) {
                                alert(err.response?.data?.error || 'เกิดข้อผิดพลาด')
                              }
                            }}
                          >
                            <i className="bi bi-check-lg"></i>
                          </button>
                          <button className="btn btn-sm btn-outline-secondary" onClick={() => setEditingCatId(null)}>
                            <i className="bi bi-x-lg"></i>
                          </button>
                        </div>
                      ) : (
                        <>
                          <span className="fw-semibold">{cat.name}</span>
                          <div>
                            <button className="btn btn-sm btn-outline-primary me-1" onClick={() => {
                              setEditingCatId(cat.id)
                              setEditingCatName(cat.name)
                            }}>
                              <i className="bi bi-pencil"></i>
                            </button>
                            <button
                              className="btn btn-sm btn-outline-danger"
                              onClick={async () => {
                                if (!window.confirm(`ต้องการลบประเภท "${cat.name}" ใช่หรือไม่?`)) return
                                try {
                                  await api.delete(`/categories/${cat.id}`)
                                  loadData()
                                } catch (err) {
                                  alert(err.response?.data?.error || 'เกิดข้อผิดพลาด')
                                }
                              }}
                            >
                              <i className="bi bi-trash"></i>
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  ))}
                </div>
              </div>
              <div className="modal-footer">
                <button className="btn btn-secondary" onClick={() => setShowCatModal(false)}>ปิด</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// Helper component to show size badges for a product
function ProductSizesBadges({ productId }) {
  const [sizes, setSizes] = useState(null)

  useEffect(() => {
    api.get(`/products/${productId}`).then(res => {
      setSizes(res.data.sizes || [])
    }).catch(() => {})
  }, [productId])

  if (!sizes) return <span className="text-secondary">...</span>
  if (sizes.length === 0) return <span className="text-secondary">—</span>

  return (
    <div className="d-flex flex-wrap gap-1">
      {sizes.map(s => (
        <span
          key={s.id}
          className={`badge border ${s.quantity <= 5 && s.quantity > 0 ? 'bg-danger bg-opacity-10 text-danger' : s.quantity === 0 ? 'bg-secondary bg-opacity-10 text-secondary' : 'bg-success bg-opacity-10 text-success'}`}
          title={`${s.size_name}: ${s.quantity} ชิ้น`}
        >
          {s.size_name}:{s.quantity}
        </span>
      ))}
    </div>
  )
}

export default Products