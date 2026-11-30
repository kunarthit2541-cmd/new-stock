@echo off
:: เปิดให้เครื่องอื่นในเครือข่ายเดียวกันเข้าถึงระบบได้
:: ให้คลิกขวา > Run as administrator (ต้องเป็น Admin เท่านั้น)

echo ========================================
echo    เปิด Firewall สำหรับระบบจัดการสินค้า
echo ========================================
echo.

netsh advfirewall firewall delete rule name="Stock System 5000" >nul 2>nul
netsh advfirewall firewall delete rule name="Stock System 5173" >nul 2>nul

netsh advfirewall firewall add rule name="Stock System 5000" dir=in action=allow protocol=TCP localport=5000
netsh advfirewall firewall add rule name="Stock System 5173" dir=in action=allow protocol=TCP localport=5173

echo.
echo เปิดใช้งานเรียบร้อย
echo เครื่องอื่นเปิดได้ที่:
echo    http://192.168.1.47:5173
echo    http://192.168.1.47:5000
echo.
pause
