import React, { useState, useEffect, useRef } from 'react'

export function productOptionLabel(p) {
  const parts = [p.name]
  if (p.category_name) parts.push(`(${p.category_name})`)
  if (p.description) parts.push(p.description.length > 60 ? p.description.slice(0, 60) + '...' : p.description)
  return parts.join(' - ')
}

export default function ProductSelect({ products, value, onChange, disabled }) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const ref = useRef(null)
  const selected = products.find(p => p.id === Number(value))

  useEffect(() => {
    const onClickOutside = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false)
    }
    document.addEventListener('mousedown', onClickOutside)
    return () => document.removeEventListener('mousedown', onClickOutside)
  }, [])

  const filtered = products.filter(p => {
    const q = search.toLowerCase()
    if (!q) return true
    return (
      p.name.toLowerCase().includes(q) ||
      (p.category_name || '').toLowerCase().includes(q) ||
      (p.description || '').toLowerCase().includes(q)
    )
  })

  return (
    <div className="product-select" ref={ref}>
      <button
        type="button"
        className="product-select-btn"
        onClick={() => { setOpen(!open); setSearch(''); setTimeout(()=>{const el=document.querySelector('.product-select input'); if(el) el.focus();},0); }}
        disabled={disabled}
      >
        {selected ? (
          <>
            {selected.image ? (
              <img src={selected.image} alt="" style={{ width: 26, height: 26, objectFit: 'cover', borderRadius: 4, flexShrink: 0 }} />
            ) : (
              <i className="bi bi-image text-secondary"></i>
            )}
            <span className="flex-grow-1 text-truncate">{productOptionLabel(selected)}</span>
          </>
        ) : (
          <span className="text-secondary flex-grow-1">à¹€à¸¥à¸·à¸­à¸à¸ªà¸´à¸™à¸„à¹‰à¸²...</span>
        )}
        <i className="bi bi-chevron-down"></i>
      </button>

      {open && (
        <div className="product-select-menu">
          <div className="p-2 border-bottom">
            <input
              className="form-control form-control-sm"
              placeholder="à¸„à¹‰à¸™à¸«à¸²à¸ªà¸´à¸™à¸„à¹‰à¸²..."
              autoFocus
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
          <div className="product-select-list">
            {filtered.length === 0 ? (
              <div className="text-center text-secondary py-3 small">à¹„à¸¡à¹ˆà¸žà¸šà¸ªà¸´à¸™à¸„à¹‰à¸²</div>
            ) : (
              filtered.map(p => (
                <button
                  type="button"
                  key={p.id}
                  className={`product-select-item ${Number(value) === p.id ? 'active' : ''}`}
                  onClick={(e) => {
                    e.preventDefault()
                    e.stopPropagation()
                    onChange(p.id)
                    setOpen(false)
                    setSearch('')
                  }}
                >
                  {p.image ? (
                    <img src={p.image} alt="" style={{ width: 36, height: 36, objectFit: 'cover', borderRadius: 6, flexShrink: 0 }} />
                  ) : (
                    <div className="product-select-ph"><i className="bi bi-image"></i></div>
                  )}
                  <span className="flex-grow-1">
                    <span className="d-block product-select-name">{p.name}</span>
                    <span className="d-block small text-secondary text-truncate">
                      {[p.category_name].filter(Boolean).join(' Â· ')}
                    </span>
                  </span>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  )
}
