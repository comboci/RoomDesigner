# اصلاح حالت پیش‌فرض و نمایش جزئیات

Status: Open / Pending developer implementation
Role: Runtime Reviewer
Date: 2026-12-22

## شواهد، درخواست و معیار پذیرش

شواهد NRD db-cr-full: showAllProductDetails=true؛ سه دوربل با displayMode=code و detailView.enabled=true؛ کاتالوگ دوربل‌ها iconic. index.html: applyCatalogDisplay (2460) تنظیم کاتالوگ را کپی می‌کند؛ setGlobalDisplay (2793) هنگام روشن شدن به code تبدیل می‌کند، خاموش فقط detailView را غیرفعال می‌کند؛ detailViewVisible (1820) از پرچم عمومی یا حالت نمونه استفاده می‌کند. درج اولیه باید نمای مستطیل کد محصول باشد؛ روشن شدن جزئیات تصویر واقعی مرتبط را نمایش دهد و خاموش شدن آن فقط نمای کد را باقی بگذارد. تعیین جای دقیق تصویر نسبت به مستطیل نیازمند تأیید کاربر است. حالت سراسری و نمونه همگام، حفظ مختصات، پورت، سیم و خروجی. تست درج در هر دو وضعیت و چند بار toggle.

- [ ] پیاده‌سازی و تست Developer
- [ ] تأیید Runtime Reviewer
