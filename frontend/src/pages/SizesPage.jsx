import React, { useState, useEffect } from 'react'
import api from '../api'

function SizesPage() {
  const [sizes, setSizes] = useState([])
  const [newSize, setNewSize] = useState('')
  const [editingId, setEditingId] = useState(null)
  const [editName, setEditName] = useState('')
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  useEffect(() => {
    loadSizes()
  }, [])

  const loadSizes = async () => {
    try {
      const res = await api.get('/sizes')
      setSizes(res.data)
    } catch (e) {
      console.error(e)
    }
  }

  const addSize = async (e) => {
    e.preventDefault()
    if (!newSize.trim()) return
    try {
      await api.post('/sizes', { name: newSize })
      setNewSize('')
      setSuccess('เพิ่มขนาดสำเร็จ')
      setError('')
      setTimeout(() => setSuccess(''), 2000)
      loadSizes()
    } catch (err) {
      setError(err.response?.data?.error || 'เกิดข้อผิดพลาด')
      setSuccess('')
      setTimeout(() => setError(''), 3000)
    }
  }

  const startEdit = (size) => {
    setEditingId(size.id)
    setEditName(size.name)
    setError('')
  }

  const saveEdit = async (id) => {
    if (!editName.trim()) return
    try {
      await api.put(`/sizes/${id}`, { name: editName })
      setEditingId(null)
      setSuccess('แก้ไขขนาดสำเร็จ')
      setTimeout(() => setSuccess(''), 2000)
      loadSizes()
    } catch (err) {
      setError(err.response?.data?.error || 'เกิดข้อผิดพลาด')
      setTimeout(() => setError(''), 3000)
    }
  }

  const deleteSize = async (id, name) => {
    if (!window.confirm(`ต้องการลบขนาด "${name}" ใช่หรือไม่?`)) return
    try {
      await api.delete(`/sizes/${id}`)
      loadSizes()
    } catch (err) {
      setError(err.response?.data?.error || 'เกิดข้อผิดพลาด')
      setTimeout(() => setError(''), 3000)
    }
  }

  return (
    <div>
      <div className="mb-4">
        <h1 className="page-title">จัดการขนาดสินค้า</h1>
        <p className="page-subtitle">เพิ่ม แก้ไข ขนาดสินค้าของร้าน (เช่น S, M, L, XL, 38, 40, 42)</p>
      </div>

      {error && <div className="alert alert-danger py-2">{error}</div>}
      {success && <div className="alert alert-success py-2">{success}</div>}

      <div className="row">
        <div className="col-md-5 mb-4">
          <div className="card">
            <div className="card-header">
              <i className="bi bi-plus-circle me-2"></i>
              เพิ่มขนาดใหม่
            </div>
            <div className="card-body">
              <form onSubmit={addSize} className="d-flex gap-2">
                <input
                  type="text"
                  className="form-control"
                  placeholder="เช่น S, M, L, XL, XXL, 38, 40, 42..."
                  value={newSize}
                  onChange={e => setNewSize(e.target.value)}
                />
                <button type="submit" className="btn btn-primary text-nowrap">
                  <i className="bi bi-plus-lg me-1"></i>
                  เพิ่ม
                </button>
              </form>
              <div className="mt-3 text-secondary small">
                <i className="bi bi-lightbulb me-1"></i>
                ขนาดสำเร็จรูปทั่วไป: S, M, L, XL, XXL หรือขนาดตัวเลข เช่น 38, 40, 42
              </div>
            </div>
          </div>

          <div className="card mt-4">
            <div className="card-header">
              <i className="bi bi-tag me-2"></i>
              ขนาดทั้งหมด ({sizes.length})
            </div>
            <div className="card-body">
              {sizes.length === 0 ? (
                <div className="text-center text-secondary py-3">
                  <i className="bi bi-inbox fs-4 d-block mb-2"></i>
                  ยังไม่มีขนาดสินค้า กรุณาเพิ่มก่อน
                </div>
              ) : (
                <div className="d-flex flex-wrap gap-2">
                  {sizes.map(size => (
                    <div className="d-inline-flex align-items-center border rounded-3 px-2 py-1" key={size.id}>
                      {editingId === size.id ? (
                        <>
                          <input
                            type="text"
                            className="form-control form-control-sm me-2"
                            style={{ width: '80px' }}
                            value={editName}
                            onChange={e => setEditName(e.target.value)}
                            autoFocus
                            onKeyDown={e => {
                              if (e.key === 'Enter') saveEdit(size.id)
                              if (e.key === 'Escape') setEditingId(null)
                            }}
                          />
                          <button className="btn btn-sm btn-success me-1" onClick={() => saveEdit(size.id)}>
                            <i className="bi bi-check-lg"></i>
                          </button>
                          <button className="btn btn-sm btn-outline-secondary" onClick={() => setEditingId(null)}>
                            <i className="bi bi-x-lg"></i>
                          </button>
                        </>
                      ) : (
                        <>
                          <span className="fw-bold me-2">{size.name}</span>
                          <button className="btn btn-sm btn-outline-primary me-1" onClick={() => startEdit(size)}>
                            <i className="bi bi-pencil"></i>
                          </button>
                          <button className="btn btn-sm btn-outline-danger" onClick={() => deleteSize(size.id, size.name)}>
                            <i className="bi bi-trash"></i>
                          </button>
                        </>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="col-md-7">
          <div className="card">
            <div className="card-header">
              <i className="bi bi-info-circle me-2"></i>
              ข้อมูลขนาดสินค้า
            </div>
            <div className="card-body">
              <table className="table table-hover">
                <thead>
                  <tr>
                    <th className="desktop-only">#</th>
                    <th>ชื่อขนาด</th>
                    <th>จำนวนสินค้าที่ใช้</th>
                    <th className="text-end">จัดการ</th>
                  </tr>
                </thead>
                <tbody>
                  {sizes.map((size, i) => (
                    <tr key={size.id}>
                      <td className="desktop-only text-secondary">{i + 1}</td>
                      <td>
                        {editingId === size.id ? (
                          <div className="d-flex gap-1 desktop-only">
                            <input
                              type="text"
                              className="form-control form-control-sm"
                              style={{ width: '100px' }}
                              value={editName}
                              onChange={e => setEditName(e.target.value)}
                              autoFocus
                              onKeyDown={e => {
                                if (e.key === 'Enter') saveEdit(size.id)
                                if (e.key === 'Escape') setEditingId(null)
                              }}
                            />
                            <button className="btn btn-sm btn-success me-1" onClick={() => saveEdit(size.id)}>
                              <i className="bi bi-check-lg"></i>
                            </button>
                            <button className="btn btn-sm btn-outline-secondary" onClick={() => setEditingId(null)}>
                              <i className="bi bi-x-lg"></i>
                            </button>
                          </div>
                        ) : (
                          <span className="badge bg-light text-dark border fw-bold fs-6 px-3 py-2">{size.name}</span>
                        )}
                      </td>
                      <td>
                        <span className="text-secondary">{size.usage_count ?? '—'}</span>
                      </td>
                      <td className="text-end">
                        <button className="btn btn-sm btn-outline-primary me-1" onClick={() => startEdit(size)}>
                          <i className="bi bi-pencil me-1"></i>
                          <span className="desktop-only">แก้ไข</span>
                        </button>
                        <button className="btn btn-sm btn-outline-danger" onClick={() => deleteSize(size.id, size.name)}>
                          <i className="bi bi-trash me-1"></i>
                          <span className="desktop-only">ลบ</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {sizes.length === 0 && (
                <div className="text-center text-secondary py-3">
                  <i className="bi bi-inbox fs-4 d-block mb-2"></i>
                  ยังไม่มีขนาดสินค้า
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default SizesPage