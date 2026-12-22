# بررسی خروجی JSON نقشه

Status: Open / Pending developer implementation
Role: Runtime Reviewer
Date: 2026-12-22

## شواهد، درخواست و معیار پذیرش

کاربر گزارش عدم خروجی JSON دارد ولی NRD از منوی فایل موفق است. فایل NRD دریافتی JSON معتبر با format=roomdesigner-portable/v1، 25 آبجکت و 5 کابل است. index.html: action exportJson (3600) عملاً NRD تولید می‌کند؛ exportErrorLog (1210) مسیر مستقل است. بررسی مسیر دقیق خروجی ناموفق، پیام خطا، download و تفاوت JSON/NRD؛ اگر خروجی JSON مستقل مورد انتظار است فراهم یا عنوان روشن شود. لاگ مستقل در فایل‌های دریافتی این نوبت وجود ندارد؛ ZIP مربوط به V487 و تصاویر بازیابی قبلی است. علت قطعی هنوز معلوم نیست. بدون پاک کردن داده یا تغییر NRD اصلی.

- [ ] پیاده‌سازی و تست Developer
- [ ] تأیید Runtime Reviewer
