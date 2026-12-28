# 32 — فعال‌سازی تنظیمات اختصاصی اعضای ترکیبی

Status: Open / Pending developer implementation
Date: 2026-12-28
Role: Runtime Reviewer
Related: 03, 04, 25, 26, 29

## بررسی main
index.html: liveDeviceProperties از LightingModel.editableIcons(d) برای specialVisible استفاده می‌کند؛ تنظیمات اعضای composite.parts باید مستقل در دسترس باشند.

## پذیرش
تب اختصاصی برای انتخاب عضو و ویرایش آیکون‌های قابل تنظیم آن فعال باشد؛ تغییر رنگ در صورت پشتیبانی مانند محصول مستقل، اعمال فوری در همه نماها، حفظ تنظیمات هر عضو با شناسه پایدار، جابه‌جایی، ذخیره/بازگشایی و Shortcuts؛ عدم تغییر عضو دیگر یا اجزای ثابت.

حفظ شناسه‌ها، پورت‌ها و کابل‌ها، Undo/Redo، ذخیره/بازگشایی NRD و PDF/DXF. تست مرورگر مستقل هنوز انجام نشده و تصویر جدید هنوز دریافت نشده است. محدوده فقط UI است.

- [ ] پیاده‌سازی و تست Developer
- [ ] تأیید Runtime Reviewer
