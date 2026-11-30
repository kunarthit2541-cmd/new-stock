import React, { useState, useEffect } from 'react'
import api from '../api'
import { downloadCSV } from '../csv'
import ProductSelect from '../components/ProductSelect'

const todayStr = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function StockIn() {
  const [products, setProducts] = useState([])
  const [sizes, setSizes] = useState([])
  const [categories, setCategories] = useState([])
  const [items, setItems] = useState([{ product_id: '', size_id: '', quantity: '' }])
  const [note, setNote] = useState('')
  const [stDate, setStDate] = useState(todayStr)
  const [history, setHistory] = useState([])
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [loading, setLoading] = useState(false)
  const [showHistory, setShowHistory] = useState(false)
  const [historyFilter, setHistoryFilter] = useState('')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [filterCategory, setFilterCategory] = useState('')

  useEffect(() => {
    loadData()
  }, [])

  const loadData = async () => {
    try {
      const [prodRes, sizeRes, histRes, catRes] = await Promise.all([
        api.get('/products'),
        api.get('/sizes'),
        api.get('/stock-in'),
        api.get('/categories')
      ])
      setProducts(prodRes.data)
      setSizes(sizeRes.data)
      setHistory(histRes.data)
      setCategories(catRes.data)
    } catch (e) {
      console.error(e)
    }
  }

  const getFilteredProducts = (catId) => {
    if (!catId || catId === '') return products
    return products.filter(p => String(p.category_id) === String(catId))
  }

  const getAvailableSizes = (productId) => {
    if (!productId) return []
    const product = products.find(p => p.id === Number(productId))
    if (!product) return []
    return sizes.filter(s => {
      return product.sizes?.some(ps => ps.size_id === s.id) ?? false
    })
  }

  const addItem = () => {
    setItems([...items, { product_id: '', size_id: '', quantity: '', categoryFilter: '' }])
  }

  const removeItem = (index) => {
    if (items.length === 1) {
      setItems([{ product_id: '', size_id: '', quantity: '', categoryFilter: '' }])
    } else {
      setItems(items.filter((_, i) => i !== index))
    }
  }

  const updateItem = (index, field, value) => {
    setItems(prev => {
      const newItems = [...prev]
      newItems[index] = { ...newItems[index], [field]: value }
      if (field === 'product_id') {
        newItems[index].size_id = ''
      }
      return newItems
    })
  }

  const submitStockIn = async (e) => {
    e.preventDefault()
    setError('')
    setSuccess('')

    const validItems = items.filter(i => i.product_id && i.size_id && i.quantity && Number(i.quantity) > 0)
    if (validItems.length === 0) {
      setError('กรุณาเลือกสินค้า ขนาด และกรอกจำนวนอย่างน้อย 1 รายการ')
      return
    }

    const payload = {
      items: validItems.map(i => {
        const productSize = products
          .find(p => p.id === Number(i.product_id))
          ?.sizes?.find(ps => ps.size_id === Number(i.size_id))
        return {
          product_size_id: productSize?.id,
          quantity: Number(i.quantity)
        }
      }),
      date: stDate,
      note
    }

    if (payload.items.some(i => !i.product_size_id)) {
      setError('พบข้อมูลสินค้า/ขนาดไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง')
      return
    }

    setLoading(true)
    try {
      const res = await api.post('/stock-in', payload)
      setSuccess(`รับเข้าสินค้าสำเร็จ (ใบรับ #${res.data.id})`)
      setItems([{ product_id: '', size_id: '', quantity: '', categoryFilter: '' }])
      setNote('')
      loadData()
      setTimeout(() => setSuccess(''), 3000)
    } catch (err) {
      setError(err.response?.data?.error || 'เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง')
    } finally {
      setLoading(false)
    }
  }

  const deleteRecord = async (record) => {
    if (!window.confirm(`ต้องการลบใบรับเข้าสินค้า #${record.id} ใช่หรือไม่? (จะคืนจำนวนสต๊อกให้อัตโนมัติ)`)) return
    try {
      await api.delete(`/stock-in/${record.id}`)
      loadData()
      setSuccess('ลบรายการรับเข้าสำเร็จ')
      setTimeout(() => setSuccess(''), 2000)
    } catch (err) {
      setError(err.response?.data?.error || 'เกิดข้อผิดพลาด')
    }
  }

  const formatDate = (dateStr) => {
    if (!dateStr) return ''
    const d = new Date(dateStr.length <= 10 ? `${dateStr}T00:00:00` : dateStr)
    return d.toLocaleDateString('th-TH')
  }

  const exportHistoryCSV = () => {
    const header = ['เลขที่ใบรับ', 'วันที่', 'สินค้า', 'ประเภท', 'Size', 'จำนวน', 'รายละเอียด', 'หมายเหตุ']
    const rows = []
    filteredHistory.forEach(record => {
      record.items.forEach(item => {
        rows.push([
          `#${record.id}`,
          formatDate(record.date),
          item.product_name,
          item.category_name || '',
          item.size_name,
          item.quantity,
          item.description || '',
          record.note || ''
        ])
      })
    })
    downloadCSV(`stock-in-history-${new Date().toISOString().slice(0, 10)}.csv`, header, rows)
  }

  const getDateKey = (dateStr) => {
    if (!dateStr) return ''
    const d = new Date(dateStr.length <= 10 ? `${dateStr}T00:00:00` : dateStr)
    const y = d.getFullYear()
    const m = String(d.getMonth() + 1).padStart(2, '0')
    const day = String(d.getDate()).padStart(2, '0')
    return `${y}-${m}-${day}`
  }

  const filteredHistory = history.filter(record => {
    if (historyFilter && !record.items.some(i => i.product_name === historyFilter)) return false
    const dateKey = getDateKey(record.date)
    if (dateFrom && dateKey < dateFrom) return false
    if (dateTo && dateKey > dateTo) return false
    return true
  })

  const historyProducts = [...new Set(history.flatMap(r => r.items.map(i => i.product_name)))].filter(Boolean)

  return (
    <div>
      <div className="mb-4 d-flex justify-content-between align-items-center flex-wrap gap-2">
        <div>
          <h1 className="page-title">รับเข้าสินค้า</h1>
          <p className="page-subtitle">บันทึกรับสินค้าเข้าสต๊อก</p>
        </div>
        <button
          className="btn btn-outline-secondary"
          onClick={() => setShowHistory(!showHistory)}
        >
          <i className={`bi ${showHistory ? 'bi-plus-circle' : 'bi-clock-history'} me-1`}></i>
          {showHistory ? 'ซ่อนประวัติ' : 'ประวัติการรับเข้า'}
        </button>
      </div>

      {error && <div className="alert alert-danger py-2">{error}</div>}
      {success && <div className="alert alert-success py-2">{success}</div>}

      {showHistory ? (
        <div className="card">
          <div className="card-header d-flex justify-content-between align-items-center">
            <span><i className="bi bi-clock-history me-2"></i>ประวัติการรับเข้าสินค้า</span>
            <button className="btn btn-sm btn-outline-success" onClick={exportHistoryCSV} disabled={filteredHistory.length === 0}>
              <i className="bi bi-file-earmark-excel me-1"></i>Export CSV
            </button>
          </div>
          <div className="card-body">
            <div className="d-flex flex-wrap align-items-center gap-2 mb-3">
              <span className="text-secondary small">
                <i className="bi bi-funnel me-1"></i>กรองสินค้า:
              </span>
              <select
                className="form-select form-select-sm"
                style={{ maxWidth: '280px' }}
                value={historyFilter}
                onChange={e => setHistoryFilter(e.target.value)}
              >
                <option value="">ทุกสินค้า</option>
                {historyProducts.map(name => (
                  <option key={name} value={name}>{name}</option>
                ))}
              </select>
              <span className="text-secondary small">
                <i className="bi bi-calendar3 me-1"></i>วันที่:
              </span>
              <input
                type="date"
                className="form-control form-control-sm"
                style={{ maxWidth: '150px' }}
                value={dateFrom}
                onChange={e => setDateFrom(e.target.value)}
                title="ตั้งแต่วันที่"
              />
              <span className="text-secondary small">ถึง</span>
              <input
                type="date"
                className="form-control form-control-sm"
                style={{ maxWidth: '150px' }}
                value={dateTo}
                onChange={e => setDateTo(e.target.value)}
                title="ถึงวันที่"
              />
              {(historyFilter || dateFrom || dateTo) && (
                <button className="btn btn-sm btn-outline-secondary" onClick={() => {
                  setHistoryFilter('')
                  setDateFrom('')
                  setDateTo('')
                }}>
                  <i className="bi bi-x-lg me-1"></i>ล้างกรอง
                </button>
              )}
            </div>
            {filteredHistory.length === 0 ? (
              <div className="text-center text-secondary py-4">
                <i className="bi bi-inbox fs-3 d-block mb-2"></i>
                {history.length === 0 ? 'ยังไม่มีประวัติการรับเข้า' : 'ไม่พบประวัติที่ตรงกับสินค้าที่เลือก'}
              </div>
            ) : (
              <div className="table-responsive">
                <table className="table table-sm table-hover">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>วันที่</th>
                      <th>สินค้า</th>
                      <th className="text-end">จำนวน</th>
                      <th>หมายเหตุ</th>
                      <th className="text-end">จัดการ</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredHistory.map(record => (
                      <tr key={record.id}>
                        <td>#{record.id}</td>
                        <td className="small text-nowrap">{formatDate(record.date)}</td>
                        <td>
                          {record.items.map((item, i) => (
                            <div key={i} className="mb-1">
                              <div className="d-flex align-items-center gap-2">
                                {item.image && (
                                  <img src={item.image} alt={item.product_name} style={{ width: '28px', height: '28px', objectFit: 'cover', borderRadius: '5px', flexShrink: 0 }} />
                                )}
                                <span className="fw-semibold">{item.product_name}</span>
                                {item.category_name && (
                                  <span className="badge bg-info bg-opacity-10 text-info">{item.category_name}</span>
                                )}
                                <span className="badge bg-light text-dark border">Size {item.size_name}</span>
                                <span className="text-success">+{item.quantity}</span>
                              </div>
                              {item.description && (
                                <div className="small text-secondary mt-1" style={{ paddingLeft: item.image ? '36px' : 0 }}>
                                  {item.description}
                                </div>
                              )}
                            </div>
                          ))}
                        </td>
                        <td className="text-end text-success fw-bold">+{record.totalItems}</td>
                        <td className="small">{record.note || '-'}</td>
                        <td className="text-end">
                          <button className="btn btn-sm btn-outline-danger" onClick={() => deleteRecord(record)}>
                            <i className="bi bi-trash"></i>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="card">
          <div className="card-header">
            <i className="bi bi-box-arrow-in-down me-2 text-success"></i>
            ฟอร์มรับเข้าสินค้า
          </div>
          <div className="card-body">
            <form onSubmit={submitStockIn}>
              <div className="row g-2 align-items-end mb-3">
                <div className="col-md-4">
                  <label className="form-label fw-semibold mb-1">วันที่รับเข้า <span className="text-danger">*</span></label>
                  <input
                    type="date"
                    className="form-control"
                    value={stDate}
                    onChange={e => setStDate(e.target.value)}
                    required
                  />
                </div>
                <div className="col-md-8 text-secondary small">
                  <i className="bi bi-info-circle me-1"></i>
                  ยอดที่รับเข้าจะรวมเข้ากับสต็อกทั้งหมดของสินค้า/Size นั้น
                </div>
              </div>
              {items.map((item, index) => (
                <div className="item-row" key={index}>
                  <div className="d-flex justify-content-between align-items-center mb-2">
                    <span className="fw-semibold d-flex align-items-center gap-2">
                      <i className="bi bi-basket me-1"></i>
                      รายการที่ {index + 1}
                      {item.product_id && (
                        <ProductThumb productId={item.product_id} products={products} />
                      )}
                    </span>
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-danger"
                      onClick={() => removeItem(index)}
                    >
                      <i className="bi bi-trash"></i>
                    </button>
                  </div>
                  <div className="row g-2">
                    <div className="col-12 col-md-3">
                      <select
                        className="form-select"
                        value={item.categoryFilter || ''}
                        onChange={e => {
                          const newItems = [...items]
                          newItems[index].categoryFilter = e.target.value
                          newItems[index].product_id = ''
                          newItems[index].size_id = ''
                          setItems(newItems)
                        }}
                      >
                        <option value="">ทุกประเภทสินค้า</option>
                        {categories.map(c => (
                          <option key={c.id} value={c.id}>{c.name}</option>
                        ))}
                      </select>
                    </div>
                    <div className="col-12 col-md-4">
                      <ProductSelect
                        products={getFilteredProducts(item.categoryFilter)}
                        value={item.product_id}
                        onChange={v => { updateItem(index, 'product_id', v); }}
                      />
                    </div>
                    <div className="col-6 col-md-4">
                      <select
                        className="form-select"
                        value={item.size_id}
                        onChange={e => updateItem(index, 'size_id', e.target.value)}
                        required
                        disabled={!item.product_id}
                      >
                        <option value="">
                          {item.product_id ? 'เลือกขนาด...' : 'เลือกสินค้าก่อน'}
                        </option>
                        {getAvailableSizes(item.product_id).map(s => (
                          <option key={s.id} value={s.id}>{s.name}</option>
                        ))}
                      </select>
                    </div>
                    <div className="col-6 col-md-3">
                      <input
                        type="number"
                        className="form-control"
                        min="1"
                        placeholder="จำนวน"
                        value={item.quantity}
                        onChange={e => updateItem(index, 'quantity', e.target.value)}
                        required
                      />
                    </div>
                  </div>

                  {item.product_id && (
                    <ProductDetails product={products.find(p => p.id === Number(item.product_id))} />
                  )}
                </div>
              ))}

              <button type="button" className="btn btn-outline-primary btn-sm w-100 mb-3" onClick={addItem}>
                <i className="bi bi-plus-lg me-1"></i>
                เพิ่มรายการสินค้า
              </button>

              <div className="mb-3">
                <label className="form-label fw-semibold">หมายเหตุ</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="เช่น รับจากซัพพลายเออร์, รับมาจากสาขาอื่น..."
                  value={note}
                  onChange={e => setNote(e.target.value)}
                />
              </div>

              <button type="submit" className="btn btn-success w-100 py-2" disabled={loading}>
                {loading ? (
                  <><span className="spinner-border spinner-border-sm me-2"></span>กำลังบันทึก...</>
                ) : (
                  <><i className="bi bi-check-lg me-1"></i>บันทึกรับเข้าสินค้า</>
                )}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

function validItemsCount(items) {
  return items.filter(i => i.product_id && i.size_id && i.quantity).length
}

function ProductThumb({ productId, products, size }) {
  const product = products.find(p => p.id === Number(productId))
  if (!product || !product.image) return null
  return (
    <img
      src={product.image}
      alt={product.name}
      style={{ width: size || '30px', height: size || '30px', objectFit: 'cover', borderRadius: '6px', border: '1px solid #dee2e6' }}
      title={product.name}
    />
  )
}

function ProductDetails({ product }) {
  if (!product) return null
  return (
    <div className="d-flex align-items-center gap-3 mt-2 p-2 border rounded bg-white" style={{ borderColor: '#dee2e6 !important' }}>
      {product.image ? (
        <img src={product.image} alt={product.name} style={{ width: '52px', height: '52px', objectFit: 'cover', borderRadius: '8px', flexShrink: 0 }} />
      ) : (
        <div className="d-flex align-items-center justify-content-center text-secondary" style={{ width: '52px', height: '52px', borderRadius: '8px', background: '#f1f3f5', flexShrink: 0 }}>
          <i className="bi bi-image"></i>
        </div>
      )}
      <div className="flex-grow-1 small">
        <div className="fw-semibold">{product.name}</div>
        <div className="d-flex flex-wrap gap-2 text-secondary mt-1">
          {product.category_name && (
            <span className="badge bg-info bg-opacity-10 text-info">{product.category_name}</span>
          )}
          {product.code && <span>รหัส: {product.code}</span>}
        </div>
        {product.description && <div className="text-secondary mt-1">{product.description}</div>}
        {product.sizes && product.sizes.length > 0 ? (
          <div className="text-secondary mt-1">
            Size ที่มีสต๊อก:
            <span className="ms-1">
              {product.sizes.map((s, i) => (
                <span key={s.id} className={`badge me-1 ${s.quantity === 0 ? 'bg-secondary bg-opacity-25 text-secondary' : 'bg-success bg-opacity-10 text-success'}`}>
                  {s.size_name}:{s.quantity}
                </span>
              ))}
            </span>
          </div>
        ) : (
          <div className="text-secondary mt-1">ยังไม่ได้กำหนด Size</div>
        )}
      </div>
    </div>
  )
}

export default StockIn