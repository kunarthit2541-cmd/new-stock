import React from 'react'
import { NavLink, Outlet } from 'react-router-dom'

function Layout() {
  const navItems = [
    { to: '/', icon: 'bi-speedometer2', label: 'หน้าหลัก' },
    { to: '/products', icon: 'bi-box-seam', label: 'จัดการสินค้า' },
    { to: '/sizes', icon: 'bi-rulers', label: 'ขนาดสินค้า' },
    { to: '/stock-in', icon: 'bi-arrow-down-circle', label: 'รับเข้าสินค้า' },
    { to: '/stock-out', icon: 'bi-arrow-up-circle', label: 'จ่ายสินค้าออก' },
    { to: '/inventory', icon: 'bi-clipboard-data', label: 'รายงานคงเหลือ' },
  ]

  return (
    <div className="d-flex min-vh-100">
      {/* Sidebar for desktop */}
      <nav className="d-none d-md-flex flex-column bg-dark text-white p-3" style={{ width: '250px', minHeight: '100vh' }}>
        <div className="mb-4 px-2 py-1">
          <h5 className="mb-0 fw-bold">
            <i className="bi bi-shop me-2"></i>
            ร้านเสื้อผ้ากีฬา
          </h5>
          <small className="text-secondary">ระบบจัดการสินค้า</small>
        </div>
        <ul className="nav flex-column">
          {navItems.map(item => (
            <li className="nav-item mb-1" key={item.to}>
              <NavLink
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `nav-link text-white d-flex align-items-center py-2 px-3 rounded ${
                    isActive ? 'bg-primary' : 'text-white-50 hover-nav'
                  }`
                }
              >
                <i className={`bi ${item.icon} me-3`}></i>
                {item.label}
              </NavLink>
            </li>
          ))}
        </ul>
        <div className="mt-auto px-2 py-2 text-secondary small">
          <i className="bi bi-info-circle me-1"></i>
          Stock System v1.0
        </div>
      </nav>

      {/* Mobile navbar */}
      <div className="d-md-none fixed-bottom bg-dark text-white">
        <div className="d-flex justify-content-around py-2">
          {navItems.map(item => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `d-flex flex-column align-items-center small text-decoration-none px-1 ${
                  isActive ? 'text-primary' : 'text-white-50'
                }`
              }
            >
              <i className={`bi ${item.icon} fs-5`}></i>
              <small>{item.label}</small>
            </NavLink>
          ))}
        </div>
      </div>

      {/* Main content */}
      <main className="flex-grow-1" style={{ paddingBottom: '70px' }}>
        <div className="container-fluid py-4 px-md-4">
          <Outlet />
        </div>
      </main>
    </div>
  )
}

export default Layout