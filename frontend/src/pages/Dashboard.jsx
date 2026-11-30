import React, { useState, useEffect, useCallback } from 'react'
import api from '../api'

function BarChartLegend({ showZero }) {
  return (
    <div className="d-flex gap-3 mb-3 small">
      <span className="d-flex align-items-center gap-1">
        <span className="d-inline-block rounded" style={{ width: '14px', height: '14px', background: '#198754' }}></span>
        รับเข้า
      </span>
      <span className="d-flex align-items-center gap-1">
        <span className="d-inline-block rounded" style={{ width: '14px', height: '14px', background: '#dc3545' }}></span>
        จ่ายออก
      </span>
    </div>
  )
}

function DailyBarChart({ data }) {
  const maxVal = Math.max(...data.map(d => Math.max(d.stockIn, d.stockOut)), 1)
  const barW = data.length > 40 ? 6 : data.length > 16 ? 10 : 16
  const barPx = (v) => (v / maxVal) * 120
  return (
    <div>
      <BarChartLegend />
      <div className="d-flex align-items-end justify-content-between gap-1" style={{ height: '180px', overflowX: 'auto' }}>
        {data.map((d, i) => (
          <div key={i} className="d-flex flex-column align-items-center flex-grow-1" style={{ height: '100%', justifyContent: 'flex-end', minWidth: '0' }}>
            <div className="d-flex align-items-end justify-content-center gap-1" style={{ height: '150px' }}>
              <div className="d-flex flex-column align-items-center justify-content-end" style={{ height: '100%' }}>
                {d.stockIn > 0 && (
                  <div className="fw-bold" style={{ fontSize: '0.6rem', color: '#198754', lineHeight: '1.1', whiteSpace: 'nowrap' }}>
                    {d.stockIn.toLocaleString('th-TH')}
                  </div>
                )}
                <div
                  title={`รับเข้า ${d.stockIn.toLocaleString('th-TH')} ชิ้น`}
                  className="bg-success rounded-top"
                  style={{ width: `${barW}px`, height: `${barPx(d.stockIn)}px`, minHeight: d.stockIn > 0 ? '3px' : '0' }}
                ></div>
              </div>
              <div className="d-flex flex-column align-items-center justify-content-end" style={{ height: '100%' }}>
                {d.stockOut > 0 && (
                  <div className="fw-bold" style={{ fontSize: '0.6rem', color: '#dc3545', lineHeight: '1.1', whiteSpace: 'nowrap' }}>
                    {d.stockOut.toLocaleString('th-TH')}
                  </div>
                )}
                <div
                  title={`จ่ายออก ${d.stockOut.toLocaleString('th-TH')} ชิ้น`}
                  className="bg-danger rounded-top"
                  style={{ width: `${barW}px`, height: `${barPx(d.stockOut)}px`, minHeight: d.stockOut > 0 ? '3px' : '0' }}
                ></div>
              </div>
            </div>
            <div className="text-secondary text-center mt-1" style={{ fontSize: '0.68rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '100%' }}>
              {d.label}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

function TotalBars({ totalIn, totalOut, totalRemaining }) {
  const maxVal = Math.max(totalIn, totalOut, totalRemaining, 1)
  const items = [
    { label: 'รับเข้ารวม', value: totalIn, color: 'success', icon: 'bi-arrow-down-circle' },
    { label: 'จ่ายออกรวม', value: totalOut, color: 'danger', icon: 'bi-arrow-up-circle' },
    { label: 'คงเหลือรวม', value: totalRemaining, color: 'primary', icon: 'bi-boxes' },
  ]
  return (
    <div>
      {items.map((it, i) => (
        <div className="mb-3" key={i}>
          <div className="d-flex justify-content-between small mb-1">
            <span><i className={`bi ${it.icon} text-${it.color} me-1`}></i>{it.label}</span>
            <span className="fw-bold">{Number(it.value).toLocaleString('th-TH')} ชิ้น</span>
          </div>
          <div className="progress" style={{ height: '12px' }}>
            <div className={`progress-bar bg-${it.color}`} role="progressbar" style={{ width: `${(it.value / maxVal) * 100}%` }}></div>
          </div>
        </div>
      ))}
    </div>
  )
}

const fmt = (d) => {
    const y = d.getFullYear()
    const m = String(d.getMonth() + 1).padStart(2, '0')
    const day = String(d.getDate()).padStart(2, '0')
    return `${y}-${m}-${day}`
  }

function StockChartCard() {
  const [from, setFrom] = useState(() => { const d = new Date(); d.setDate(d.getDate() - 6); return fmt(d) })
  const [to, setTo] = useState(() => fmt(new Date()))
  const [chartData, setChartData] = useState(null)

  const loadChart = useCallback(async () => {
    try {
      const res = await api.get('/chart', { params: { from, to } })
      setChartData(res.data)
    } catch (e) {
      console.error(e)
    }
  }, [from, to])

  useEffect(() => { loadChart() }, [loadChart])

  const quickRange = (days) => {
    const d = new Date()
    d.setDate(d.getDate() - (days - 1))
    setFrom(fmt(d))
    setTo(fmt(new Date()))
  }

  const presets = [{ d: 7, l: '7 วัน' }, { d: 14, l: '14 วัน' }, { d: 30, l: '30 วัน' }, { d: 60, l: '60 วัน' }]

  return (
    <div className="card mb-4">
      <div className="card-header">
        <i className="bi bi-bar-chart me-2 text-success"></i>
        กราฟแท่งกิจกรรมสินค้า
      </div>
      <div className="card-body">
        <div className="row g-2 align-items-end mb-3">
          <div className="col-6 col-md-3">
            <label className="form-label small mb-1">จากวันที่</label>
            <input type="date" className="form-control form-control-sm" value={from} max={to} onChange={e => setFrom(e.target.value)} />
          </div>
          <div className="col-6 col-md-3">
            <label className="form-label small mb-1">ถึงวันที่</label>
            <input type="date" className="form-control form-control-sm" value={to} min={from} onChange={e => setTo(e.target.value)} />
          </div>
          <div className="col-12 col-md-6">
            <label className="form-label small mb-1 d-block d-md-none">&nbsp;</label>
            <div className="d-flex flex-wrap gap-2">
              {presets.map(p => (
                <button key={p.d} className="btn btn-sm btn-outline-primary" onClick={() => quickRange(p.d)}>{p.l}</button>
              ))}
            </div>
          </div>
        </div>

        {chartData ? (
          <div className="row g-4">
            <div className="col-lg-8">
              <DailyBarChart data={chartData.chart} />
            </div>
            <div className="col-lg-4">
              <div className="pt-3 pt-lg-0 ps-lg-4">
                <div className="small fw-semibold text-secondary mb-3">สรุปช่วงเวลานี้</div>
                <TotalBars totalIn={chartData.totalIn} totalOut={chartData.totalOut} totalRemaining={chartData.totalRemaining} />
              </div>
            </div>
          </div>
        ) : (
          <div className="text-center py-4 text-secondary">
            <span className="spinner-border spinner-border-sm me-2"></span>กำลังโหลด...
          </div>
        )}
      </div>
    </div>
  )
}

function Dashboard() {
  const [data, setData] = useState(null)
  const [activity, setActivity] = useState([])

  useEffect(() => {
    loadDashboard()
  }, [])

  const loadDashboard = async () => {
    try {
      const [dashRes, actRes] = await Promise.all([
        api.get('/dashboard'),
        api.get('/activity')
      ])
      setData(dashRes.data)
      setActivity(actRes.data)
    } catch (e) {
      console.error(e)
    }
  }

  const formatDate = (dateStr) => {
    if (!dateStr) return ''
    const d = new Date(dateStr.length <= 10 ? `${dateStr}T00:00:00` : dateStr)
    return d.toLocaleDateString('th-TH') + ' ' + d.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })
  }

  const getStockClass = (qty) => {
    if (qty <= 5) return 'text-danger fw-bold'
    if (qty <= 10) return 'text-warning fw-bold'
    return 'text-success fw-bold'
  }

  if (!data) {
    return (
      <div className="text-center py-5">
        <div className="spinner-border text-primary" role="status"></div>
        <p className="mt-3 text-secondary">กำลังโหลดข้อมูล...</p>
      </div>
    )
  }

  const cards = [
    { label: 'สินค้าทั้งหมด', value: data.totalProducts, icon: 'bi-box-seam', color: 'primary' },
    { label: 'จำนวน Size', value: data.totalSizes, icon: 'bi-rulers', color: 'info' },
    { label: 'คงเหลือรวม', value: data.totalStock.toLocaleString(), icon: 'bi-boxes', color: 'success' },
  ]

  return (
    <div>
      <div className="mb-4">
        <h1 className="page-title">หน้าหลัก</h1>
        <p className="page-subtitle">ภาพรวมระบบจัดการสินค้า</p>
      </div>

      {/* Summary cards */}
      <div className="row g-3 mb-4">
        {cards.map((card, i) => (
          <div className="col-6 col-md-3" key={i}>
            <div className="card h-100">
              <div className="card-body d-flex align-items-center">
                <div className={`bg-${card.color} bg-opacity-10 rounded-3 p-3 me-3`}>
                  <i className={`bi ${card.icon} fs-4 text-${card.color}`}></i>
                </div>
                <div>
                  <div className="text-secondary small">{card.label}</div>
                  <div className="fs-4 fw-bold">{card.value}</div>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Bar chart */}
      <StockChartCard />

      <div className="row g-3 mb-4">
        {/* Today's summary */}
        <div className="col-md-6">
          <div className="card">
            <div className="card-header">
              <i className="bi bi-calendar-check me-2"></i>
              วันนี้ ({new Date().toLocaleDateString('th-TH')})
            </div>
            <div className="card-body">
              <div className="d-flex justify-content-around text-center">
                <div>
                  <div className="fs-3 fw-bold text-success">{data.todayStockIn}</div>
                  <div className="text-secondary small">
                    <i className="bi bi-arrow-down-circle me-1"></i>รับเข้า
                  </div>
                </div>
                <div>
                  <div className="fs-3 fw-bold text-danger">{data.todayStockOut}</div>
                  <div className="text-secondary small">
                    <i className="bi bi-arrow-up-circle me-1"></i>จ่ายออก
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Low stock alert */}
        <div className="col-md-6">
          <div className="card">
            <div className="card-header">
              <i className="bi bi-exclamation-triangle me-2 text-warning"></i>
              สินค้าใกล้หมด (คงเหลือ ≤ 5)
            </div>
            <div className="card-body p-0">
              {data.lowStock.length === 0 ? (
                <div className="p-3 text-center text-success">
                  <i className="bi bi-check-circle fs-5 me-1"></i>
                  ไม่มีสินค้าใกล้หมด
                </div>
              ) : (
                <div className="table-responsive">
                  <table className="table table-sm mb-0">
                    <thead>
                      <tr>
                        <th>สินค้า</th>
                        <th>Size</th>
                        <th className="text-end">คงเหลือ</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.lowStock.map((item, i) => (
                        <tr key={i}>
                          <td>
                            <div className="d-flex align-items-center gap-2">
                              {item.image ? (
                                <img src={item.image} alt={item.product_name} style={{ width: '30px', height: '30px', objectFit: 'cover', borderRadius: '5px' }} />
                              ) : null}
                              {item.product_name}
                            </div>
                          </td>
                          <td><span className="badge bg-light text-dark border">{item.size_name}</span></td>
                          <td className={`text-end ${getStockClass(item.quantity)}`}>{item.quantity}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="row g-3">
        {/* Recent stock in */}
        <div className="col-md-6">
          <div className="card">
            <div className="card-header">
              <i className="bi bi-arrow-down-circle me-2 text-success"></i>
              รับเข้าล่าสุด
            </div>
            <div className="card-body p-0">
              {data.recentStockIn.length === 0 ? (
                <div className="p-3 text-center text-secondary">ยังไม่มีข้อมูล</div>
              ) : (
                <div className="table-responsive">
                  <table className="table table-sm mb-0">
                    <thead>
                      <tr>
                        <th>#</th>
                        <th>วันที่</th>
                        <th className="text-end">หมายเหตุ</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.recentStockIn.map(r => (
                        <tr key={r.id}>
                          <td>#{r.id}</td>
                          <td className="small">{formatDate(r.date)}</td>
                          <td className="small text-end">{r.note || '-'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Recent stock out */}
        <div className="col-md-6">
          <div className="card">
            <div className="card-header">
              <i className="bi bi-arrow-up-circle me-2 text-danger"></i>
              จ่ายออกล่าสุด
            </div>
            <div className="card-body p-0">
              {data.recentStockOut.length === 0 ? (
                <div className="p-3 text-center text-secondary">ยังไม่มีข้อมูล</div>
              ) : (
                <div className="table-responsive">
                  <table className="table table-sm mb-0">
                    <thead>
                      <tr>
                        <th>#</th>
                        <th>วันที่</th>
                        <th>ลูกค้า</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.recentStockOut.map(r => (
                        <tr key={r.id}>
                          <td>#{r.id}</td>
                          <td className="small">{formatDate(r.date)}</td>
                          <td className="small">{r.customer_name || '-'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Activity log */}
      <div className="card mt-4">
        <div className="card-header">
          <i className="bi bi-clock-history me-2"></i>
          กิจกรรมล่าสุด
        </div>
        <div className="card-body p-0">
          {activity.length === 0 ? (
            <div className="p-3 text-center text-secondary">ยังไม่มีกิจกรรม</div>
          ) : (
            <div className="list-group list-group-flush">
              {activity.map((log, i) => (
                <div className="list-group-item d-flex align-items-center" key={i}>
                  <span className="me-3">
                    {log.type === 'product' && <i className="bi bi-box-seam text-primary"></i>}
                    {log.type === 'category' && <i className="bi bi-tags text-info"></i>}
                    {log.type === 'size' && <i className="bi bi-rulers text-secondary"></i>}
                    {log.type === 'stock_in' && <i className="bi bi-arrow-down-circle text-success"></i>}
                    {log.type === 'stock_out' && <i className="bi bi-arrow-up-circle text-danger"></i>}
                  </span>
                  <span className="flex-grow-1 small">{log.description}</span>
                  <span className="text-secondary small">{formatDate(log.date)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default Dashboard