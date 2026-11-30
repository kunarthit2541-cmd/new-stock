import React, { useState, useEffect, useCallback, useMemo } from 'react'
import api from '../api'

function Inventory() {
  const [inventory, setInventory] = useState([])
  const [products, setProducts] = useState([])
  const [categories, setCategories] = useState([])
  const [sizes, setSizes] = useState([])

  const [filterCategory, setFilterCategory] = useState('')
  const [filterSize, setFilterSize] = useState('')
  const [searchTerm, setSearchTerm] = useState('')
  const [filterStatus, setFilterStatus] = useState('')
  const [filterDate, setFilterDate] = useState('')
  const [reportDate, setReportDate] = useState(() => {
    const d = new Date()
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  })

  const loadData = useCallback(async () => {
    try {
      const [invRes, prodRes, catRes, sizeRes] = await Promise.all([
        api.get('/inventory'),
        api.get('/products'),
        api.get('/categories'),
        api.get('/sizes')
      ])
      setInventory(invRes.data)
      setProducts(prodRes.data)
      setCategories(catRes.data)
      setSizes(sizeRes.data)
    } catch (e) {
      console.error(e)
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  const getStatusInfo = (qty) => {
    if (qty <= 0) return { label: 'หมด', color: 'bg-secondary', text: 'text-secondary' }
    if (qty <= 5) return { label: 'ใกล้หมด', color: 'bg-danger', text: 'text-danger' }
    if (qty <= 10) return { label: 'น้อย', color: 'bg-warning', text: 'text-warning' }
    return { label: 'ปกติ', color: 'bg-success', text: 'text-success' }
  }

  // รวมยอดทุก size ของแต่ละสินค้า ตามวันที่ (เมื่อไม่กรอง size)
  const productGroups = useMemo(() => {
    const map = new Map()
    for (const it of inventory) {
      const key = `${it.product_id}|${it.date}`
      let g = map.get(key)
      if (!g) {
        g = {
          product_id: it.product_id,
          product_name: it.product_name,
          date: it.date,
          image: it.image,
          description: it.description,
          category_id: it.category_id,
          category_name: it.category_name,
          totalQty: 0,
          sizeRows: []
        }
        map.set(key, g)
      }
      g.totalQty += it.quantity
      g.sizeRows.push({ size_id: it.size_id, size_name: it.size_name, quantity: it.quantity })
    }
    return [...map.values()]
  }, [inventory])

  const isGrouped = !filterSize

  const matchGroup = (g) => {
    if (filterCategory && String(g.category_id) !== String(filterCategory)) return false
    if (filterDate && g.date !== filterDate) return false
    if (searchTerm) {
      const q = searchTerm.toLowerCase()
      const hit =
        g.product_name.toLowerCase().includes(q) ||
        (g.description || '').toLowerCase().includes(q) ||
        (g.category_name || '').toLowerCase().includes(q)
      if (!hit) return false
    }
    if (filterStatus) {
      if (filterStatus === 'out' && g.totalQty !== 0) return false
      if (filterStatus === 'low' && (g.totalQty === 0 || g.totalQty > 5)) return false
      if (filterStatus === 'medium' && (g.totalQty <= 5 || g.totalQty > 10)) return false
      if (filterStatus === 'ok' && g.totalQty <= 10) return false
    }
    return true
  }

  const filteredGroups = productGroups.filter(matchGroup)

  const filteredInventory = inventory.filter(item => {
    if (filterCategory && String(item.category_id) !== String(filterCategory)) return false
    if (filterSize && String(item.size_id) !== String(filterSize)) return false
    if (filterDate && item.date !== filterDate) return false
    if (searchTerm) {
      const q = searchTerm.toLowerCase()
      const match =
        item.product_name.toLowerCase().includes(q) ||
        (item.description || '').toLowerCase().includes(q) ||
        (item.category_name || '').toLowerCase().includes(q)
      if (!match) return false
    }
    if (filterStatus) {
      if (filterStatus === 'out' && item.quantity !== 0) return false
      if (filterStatus === 'low' && (item.quantity === 0 || item.quantity > 5)) return false
      if (filterStatus === 'medium' && (item.quantity <= 5 || item.quantity > 10)) return false
      if (filterStatus === 'ok' && item.quantity <= 10) return false
    }
    return true
  })

  const listedRows = isGrouped ? filteredGroups : filteredInventory

  const stockDates = useMemo(() => [...new Set(inventory.map(r => r.date))].filter(Boolean).sort().reverse(), [inventory])

  const formatRowDate = (dateStr) => {
    if (!dateStr) return ''
    return new Date(dateStr + 'T00:00:00').toLocaleDateString('th-TH', { day: '2-digit', month: '2-digit', year: 'numeric' })
  }

  const reportDateLabel = reportDate
    ? new Date(reportDate + 'T00:00:00').toLocaleDateString('th-TH', { day: '2-digit', month: '2-digit', year: 'numeric' })
    : new Date().toLocaleDateString('th-TH', { day: '2-digit', month: '2-digit', year: 'numeric' })

  const totalQuantity = listedRows.reduce((sum, r) => sum + (r.totalQty ?? r.quantity), 0)

  const statusCounts = isGrouped
    ? {
        ok: productGroups.filter(g => g.totalQty > 10).length,
        medium: productGroups.filter(g => g.totalQty > 5 && g.totalQty <= 10).length,
        low: productGroups.filter(g => g.totalQty > 0 && g.totalQty <= 5).length,
        out: productGroups.filter(g => g.totalQty === 0).length,
      }
    : {
        ok: inventory.filter(i => i.quantity > 10).length,
        medium: inventory.filter(i => i.quantity > 5 && i.quantity <= 10).length,
        low: inventory.filter(i => i.quantity > 0 && i.quantity <= 5).length,
        out: inventory.filter(i => i.quantity === 0).length,
      }

  const exportCSV = () => {
    const params = new URLSearchParams()
    if (filterCategory) params.set('category', filterCategory)
    if (filterSize) params.set('size', filterSize)
    if (searchTerm) params.set('search', searchTerm)
    if (filterStatus) params.set('status', filterStatus)
    if (filterDate) params.set('date', filterDate)
    if (reportDate) params.set('reportDate', reportDate)
    const qs = params.toString()
    window.open(`/api/inventory/export${qs ? '?' + qs : ''}`, '_blank')
  }

  const printReport = () => {
    window.print()
  }

  return (
    <div>
      <div className="mb-4 d-flex justify-content-between align-items-start flex-wrap gap-2">
        <div>
          <h1 className="page-title">รายงานสินค้าคงเหลือ</h1>
          <p className="page-subtitle">รายงานสถานะสินค้าคงเหลือทั้งหมด (รวมยอดทุก Size ต่อสินค้า)</p>
          <div className="small text-secondary d-flex align-items-center flex-wrap gap-2">
            <i className="bi bi-calendar3"></i>
            <span className="text-nowrap">วันที่รายงาน:</span>
            <input
              type="date"
              className="form-control form-control-sm"
              style={{ maxWidth: '170px' }}
              value={reportDate}
              onChange={e => setReportDate(e.target.value)}
            />
            <strong className="text-dark text-nowrap">
              {reportDate ? new Date(reportDate + 'T00:00:00').toLocaleDateString('th-TH', { year: 'numeric', month: 'long', day: 'numeric' }) : ''}
            </strong>
          </div>
        </div>
        <div className="d-flex gap-2 print-hide">
          <button className="btn btn-outline-success" onClick={exportCSV}>
            <i className="bi bi-file-earmark-excel me-1"></i>
            Export CSV
          </button>
          <button className="btn btn-outline-primary" onClick={printReport}>
            <i className="bi bi-printer me-1"></i>
            พิมพ์
          </button>
        </div>
      </div>

      {/* Status cards */}
      <div className="row g-2 g-md-3 mb-4 print-hide">
        <div className="col-3 col-md-3">
          <div className={`card h-100 ${filterStatus === 'ok' ? 'border-success' : ''}`} style={{ cursor: 'pointer' }} onClick={() => setFilterStatus(filterStatus === 'ok' ? '' : 'ok')}>
            <div className="card-body text-center py-2 py-md-3">
              <div className="text-success fs-4 fw-bold">{statusCounts.ok}</div>
              <div className="text-secondary small">ปกติ</div>
            </div>
          </div>
        </div>
        <div className="col-3 col-md-3">
          <div className={`card h-100 ${filterStatus === 'medium' ? 'border-warning' : ''}`} style={{ cursor: 'pointer' }} onClick={() => setFilterStatus(filterStatus === 'medium' ? '' : 'medium')}>
            <div className="card-body text-center py-2 py-md-3">
              <div className="text-warning fs-4 fw-bold">{statusCounts.medium}</div>
              <div className="text-secondary small">น้อย</div>
            </div>
          </div>
        </div>
        <div className="col-3 col-md-3">
          <div className={`card h-100 ${filterStatus === 'low' ? 'border-danger' : ''}`} style={{ cursor: 'pointer' }} onClick={() => setFilterStatus(filterStatus === 'low' ? '' : 'low')}>
            <div className="card-body text-center py-2 py-md-3">
              <div className="text-danger fs-4 fw-bold">{statusCounts.low}</div>
              <div className="text-secondary small">ใกล้หมด</div>
            </div>
          </div>
        </div>
        <div className="col-3 col-md-3">
          <div className={`card h-100 ${filterStatus === 'out' ? 'border-secondary' : ''}`} style={{ cursor: 'pointer' }} onClick={() => setFilterStatus(filterStatus === 'out' ? '' : 'out')}>
            <div className="card-body text-center py-2 py-md-3">
              <div className="text-secondary fs-4 fw-bold">{statusCounts.out}</div>
              <div className="text-secondary small">หมด</div>
            </div>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="card mb-4 print-hide">
        <div className="card-body">
          <div className="row g-2">
            <div className="col-12 col-md-4">
              <div className="input-group">
                <span className="input-group-text"><i className="bi bi-search"></i></span>
                <input
                  type="text"
                  className="form-control"
                  placeholder="ค้นหาสินค้า..."
                  value={searchTerm}
                  onChange={e => setSearchTerm(e.target.value)}
                />
              </div>
            </div>
            <div className="col-6 col-md-3">
              <select className="form-select" value={filterCategory} onChange={e => setFilterCategory(e.target.value)}>
                <option value="">ทุกประเภท</option>
                {categories.map(c => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div className="col-6 col-md-3">
              <select className="form-select" value={filterSize} onChange={e => setFilterSize(e.target.value)}>
                <option value="">ทุก Size (รวมยอด)</option>
                {sizes.map(s => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
            <div className="col-6 col-md-3">
              <select className="form-select" value={filterDate} onChange={e => setFilterDate(e.target.value)}>
                <option value="">ทุกวันที่</option>
                {stockDates.map(d => (
                  <option key={d} value={d}>{formatRowDate(d)}</option>
                ))}
              </select>
            </div>
            <div className="col-12 col-md-2">
              {(filterCategory || filterSize || searchTerm || filterStatus || filterDate) && (
                <button className="btn btn-outline-secondary w-100" onClick={() => {
                  setFilterCategory('')
                  setFilterSize('')
                  setSearchTerm('')
                  setFilterStatus('')
                  setFilterDate('')
                }}>
                  <i className="bi bi-x-circle me-1"></i>
                  เคลียร์
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Summary */}
      <div className="card mb-4">
        <div className="card-body py-3 d-flex flex-wrap justify-content-between align-items-center">
          <div>
            <span className="text-secondary me-3">
              <i className="bi bi-list-check me-1"></i>
              สินค้า: <strong>{listedRows.length}</strong> รายการ
            </span>
            <span className="text-secondary me-3">
              <i className="bi bi-boxes me-1"></i>
              รวมคงเหลือ: <strong className="text-primary">{totalQuantity}</strong> ชิ้น
            </span>
          </div>
        </div>
      </div>

      {/* Inventory table */}
      <div className="card">
        <div className="card-header bg-white">
          <i className="bi bi-clipboard-data me-2"></i>
          รายละเอียดสินค้าคงเหลือ
          <span className="small text-secondary ms-2">
            {isGrouped ? '(คงเหลือ = รวมทุก Size)' : ''}
          </span>
        </div>
        <div className="card-body p-0">
          {/* Desktop table */}
          <div className="table-responsive desktop-only">
            <table className="table table-hover mb-0">
              <thead>
                <tr>
                  <th>#</th>
                  <th>วันที่</th>
                  <th>สินค้า</th>
                  <th>ประเภท</th>
                  <th>Size</th>
                  <th className="text-center">คงเหลือ</th>
                  <th className="text-center">สถานะ</th>
                </tr>
              </thead>
              <tbody>
                {isGrouped
                  ? filteredGroups.map((g, i) => {
                      const status = getStatusInfo(g.totalQty)
                      return (
                        <tr key={`${g.product_id}|${g.date}`}>
                          <td className="text-secondary">{i + 1}</td>
                          <td className="text-nowrap text-secondary">{formatRowDate(g.date)}</td>
                          <td className="fw-semibold">
                            <div className="d-flex align-items-center gap-2">
                              {g.image ? (
                                <img src={g.image} alt={g.product_name} style={{ width: '36px', height: '36px', objectFit: 'cover', borderRadius: '6px' }} />
                              ) : (
                                <div className="d-flex align-items-center justify-content-center text-secondary" style={{ width: '36px', height: '36px', borderRadius: '6px', background: '#f1f3f5' }}>
                                  <i className="bi bi-image"></i>
                                </div>
                              )}
                              <div>
                                <span>{g.product_name}</span>
                                {g.description && (
                                  <div className="small text-secondary" style={{ maxWidth: '260px' }}>
                                    {g.description.length > 70 ? g.description.slice(0, 70) + '...' : g.description}
                                  </div>
                                )}
                              </div>
                            </div>
                          </td>
                          <td>
                            {g.category_name
                              ? <span className="badge bg-info bg-opacity-10 text-info">{g.category_name}</span>
                              : <span className="text-secondary">—</span>}
                          </td>
                          <td>
                            <div className="d-flex flex-wrap gap-1" style={{ maxWidth: '300px' }}>
                              {g.sizeRows.map(s => (
                                <span key={s.size_id} className="badge bg-light text-dark border text-wrap">
                                  {s.size_name}: <span className="fw-bold">{s.quantity}</span>
                                </span>
                              ))}
                            </div>
                          </td>
                          <td className="text-center fw-bold fs-5">{g.totalQty}</td>
                          <td className="text-center">
                            <span className={`badge ${status.color}`}>{status.label}</span>
                          </td>
                        </tr>
                      )
                    })
                  : filteredInventory.map((item, i) => {
                      const status = getStatusInfo(item.quantity)
                      return (
                        <tr key={`${item.product_size_id}|${item.date}`}>
                          <td className="text-secondary">{i + 1}</td>
                          <td className="text-nowrap text-secondary">{formatRowDate(item.date)}</td>
                          <td className="fw-semibold">
                            <div className="d-flex align-items-center gap-2">
                              {item.image ? (
                                <img src={item.image} alt={item.product_name} style={{ width: '36px', height: '36px', objectFit: 'cover', borderRadius: '6px' }} />
                              ) : (
                                <div className="d-flex align-items-center justify-content-center text-secondary" style={{ width: '36px', height: '36px', borderRadius: '6px', background: '#f1f3f5' }}>
                                  <i className="bi bi-image"></i>
                                </div>
                              )}
                              <div>
                                <span>{item.product_name}</span>
                                {item.description && (
                                  <div className="small text-secondary" style={{ maxWidth: '260px' }}>
                                    {item.description.length > 70 ? item.description.slice(0, 70) + '...' : item.description}
                                  </div>
                                )}
                              </div>
                            </div>
                          </td>
                          <td>
                            {item.category_name
                              ? <span className="badge bg-info bg-opacity-10 text-info">{item.category_name}</span>
                              : <span className="text-secondary">—</span>}
                          </td>
                          <td><span className="badge bg-light text-dark border">{item.size_name}</span></td>
                          <td className="text-center fw-bold">{item.quantity}</td>
                          <td className="text-center">
                            <span className={`badge ${status.color}`}>{status.label}</span>
                          </td>
                        </tr>
                      )
                    })}
              </tbody>
            </table>
          </div>

          {/* Mobile cards */}
          <div className="mobile-only p-3">
            {listedRows.length === 0 && (
              <div className="text-center text-secondary py-4">
                <i className="bi bi-inbox fs-3 d-block mb-2"></i>
                ไม่พบรายการสินค้า
              </div>
            )}
            {isGrouped
              ? filteredGroups.map(g => {
                  const status = getStatusInfo(g.totalQty)
                  return (
                    <div className="card mb-2 border" key={`${g.product_id}|${g.date}`}>
                      <div className="card-body py-2">
                        <div className="d-flex gap-3">
                          {g.image ? (
                            <img src={g.image} alt={g.product_name} style={{ width: '48px', height: '48px', objectFit: 'cover', borderRadius: '8px', flexShrink: 0 }} />
                          ) : (
                            <div className="d-flex align-items-center justify-content-center text-secondary" style={{ width: '48px', height: '48px', borderRadius: '8px', background: '#f1f3f5', flexShrink: 0 }}>
                              <i className="bi bi-image"></i>
                            </div>
                          )}
                          <div className="flex-grow-1">
                            <div className="d-flex justify-content-between align-items-start">
                              <div>
                                <div className="fw-semibold">{g.product_name}</div>
                                <div className="small text-secondary">
                                  <i className="bi bi-calendar3 me-1"></i>{formatRowDate(g.date)}
                                </div>
                                {g.description && (
                                  <div className="small text-secondary">{g.description}</div>
                                )}
                                {g.category_name && (
                                  <div className="mt-1">
                                    <span className="badge bg-info bg-opacity-10 text-info">{g.category_name}</span>
                                  </div>
                                )}
                                <div className="d-flex flex-wrap gap-1 mt-1">
                                  {g.sizeRows.map(s => (
                                    <span key={s.size_id} className="badge bg-light text-dark border">
                                      {s.size_name}: <span className="fw-bold">{s.quantity}</span>
                                    </span>
                                  ))}
                                </div>
                              </div>
                              <div className="text-end">
                                <span className={`badge ${status.color} mb-1`}>{status.label}</span>
                                <div className={`fs-4 fw-bold ${status.text}`}>{g.totalQty}</div>
                                <div className="text-secondary small">คงเหลือรวม</div>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  )
                })
              : filteredInventory.map(item => {
                  const status = getStatusInfo(item.quantity)
                  return (
                    <div className="card mb-2 border" key={`${item.product_size_id}|${item.date}`}>
                      <div className="card-body py-2">
                        <div className="d-flex gap-3">
                          {item.image ? (
                            <img src={item.image} alt={item.product_name} style={{ width: '48px', height: '48px', objectFit: 'cover', borderRadius: '8px', flexShrink: 0 }} />
                          ) : (
                            <div className="d-flex align-items-center justify-content-center text-secondary" style={{ width: '48px', height: '48px', borderRadius: '8px', background: '#f1f3f5', flexShrink: 0 }}>
                              <i className="bi bi-image"></i>
                            </div>
                          )}
                          <div className="flex-grow-1">
                            <div className="d-flex justify-content-between align-items-start">
                              <div>
                                <div className="fw-semibold">{item.product_name}</div>
                                <div className="small text-secondary">
                                  <i className="bi bi-calendar3 me-1"></i>{formatRowDate(item.date)}
                                </div>
                                {item.description && (
                                  <div className="small text-secondary">{item.description}</div>
                                )}
                                <div className="d-flex align-items-center gap-2 mt-1">
                                  <span className="badge bg-light text-dark border">{item.size_name}</span>
                                  {item.category_name && (
                                    <span className="badge bg-info bg-opacity-10 text-info">{item.category_name}</span>
                                  )}
                                </div>
                              </div>
                              <div className="text-end">
                                <span className={`badge ${status.color} mb-1`}>{status.label}</span>
                                <div className={`fs-4 fw-bold ${status.text}`}>{item.quantity}</div>
                                <div className="text-secondary small">คงเหลือ</div>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  )
                })}
          </div>

          {listedRows.length === 0 && (
            <div className="text-center text-secondary py-4 desktop-only">
              <i className="bi bi-inbox fs-3 d-block mb-2"></i>
              ไม่พบรายการสินค้า
            </div>
          )}
        </div>
      </div>

      <style>{`
        @media print {
          .print-hide { display: none !important; }
          .desktop-only { display: table !important; }
          .mobile-only { display: none !important; }
        }
      `}</style>
    </div>
  )
}

export default Inventory