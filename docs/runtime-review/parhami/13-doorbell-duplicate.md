# بررسی درج ظاهراً تکراری دوربل

Status: Open / Pending developer implementation
Role: Runtime Reviewer
Date: 2026-12-22

## شواهد، درخواست و معیار پذیرش

کاربر گزارش دو دوربل با یک Drag & Drop. NRD نمونه 25 شناسه یکتا و سه دوربل متفاوت DB-BP-NE, DB-ML-NE, DB-MP-NE دارد، هر سه detailView فعال؛ شواهد تکرار واقعی رکورد در این فایل نیست. index.html: addDevice (2437) یک push دارد؛ drop handler (4655) یک insert و clear دارد؛ detailViewVisible (1820) پرچم عمومی را لحاظ می‌کند. احتمال نمایش همزمان نمای اصلی و جزئیات یا رویداد تکراری در runtime بررسی شود. تست شمارش doc.devices قبل/بعد یک drop با جزئیات روشن و خاموش، یک شناسه جدید، یک Undo، بدون درج دوم؛ نمای جزئیات نباید آبجکت مستقل باشد. علت نهایی با بازتولید مرورگر تعیین شود.

- [ ] پیاده‌سازی و تست Developer
- [ ] تأیید Runtime Reviewer
