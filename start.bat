@echo off
echo ========================================
echo    ระบบจัดการสินค้าร้านเสื้อผ้ากีฬา
echo ========================================
echo.

where node >nul 2>nul
if %errorlevel% neq 0 (
    echo [ERROR] ตรวจไม่พบ Node.js กรุณาติดตั้งก่อนที่ https://nodejs.org
    pause
    exit /b
)

echo [1/3] ตรวจสอบการติดตั้ง dependencies...
if not exist "backend\node_modules" (
    echo     กำลังติดตั้ง backend dependencies...
    cd backend
    call npm install
    if %errorlevel% neq 0 (
        echo [ERROR] ติดตั้ง backend dependencies ไม่สำเร็จ
        pause
        exit /b
    )
    cd ..
)

if not exist "frontend\node_modules" (
    echo     กำลังติดตั้ง frontend dependencies...
    cd frontend
    call npm install
    if %errorlevel% neq 0 (
        echo [ERROR] ติดตั้ง frontend dependencies ไม่สำเร็จ
        pause
        exit /b
    )
    cd ..
)

echo [2/3] เริ่มระบบ Backend (API)...
start "Stock Backend" cmd /k "cd backend && node server.js"

echo [3/3] เริ่มระบบ Frontend (Web App)...
start "Stock Frontend" cmd /k "cd frontend && npm run dev -- --host 0.0.0.0"

echo.
echo ========================================
echo    ระบบกำลังทำงาน!
echo    เครื่องนี้:  http://localhost:5173
echo    เครื่องอื่น:  http://192.168.1.47:5173
echo    (หรือใช้พอร์ต 5000: http://192.168.1.47:5000)
echo ========================================
echo.
echo หมายเหตุ: อย่าปิดหน้าต่าง cmd ทั้ง 2 หน้าต่าง
echo เพราะจะทำให้ระบบหยุดทำงาน
echo.
pause