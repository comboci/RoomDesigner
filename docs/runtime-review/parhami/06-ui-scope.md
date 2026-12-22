# محدوده فاز UI و آزمون پذیرش

Status: Scope reviewed / Pending Runtime Reviewer acceptance
Role: Runtime Reviewer
Date: 2026-12-22

## درخواست و معیار پذیرش

فقط UI و رفتار طراحی RoomDesigner؛ قیمت‌گذاری، Part Number، اتصال و انتقال به NSP Office در فاز بعد. تست انتخاب مدل، ترکیب، ذخیره/بازگشایی، Shortcuts، سیم‌کشی و خروجی PDF/DXF. هیچ تغییر سورس توسط Runtime Reviewer انجام نشود؛ مسئول پیاده‌سازی Developer است.

## وضعیت

- [x] بررسی محدوده توسط Developer (این مورد الزام مستقل برای تغییر رفتار سورس ندارد)
- [ ] آزمون پذیرش و تأیید Runtime Reviewer

## نتیجه بررسی ایستا — 2026-12-22

محدوده فاز حاضر فقط طراحی و UI است. قابلیت‌های قبلی، از جمله مسیرهای موجود Part Number، حذف یا تغییر داده نشوند. قیمت‌گذاری و یکپارچه‌سازی NSP Office در این فاز توسعه داده نشوند.

| مسیر پذیرش | محل بررسی در سورس | آزمون پذیرش دستی (اجرا نشده) |
|---|---|---|
| انتخاب مدل | index.html: addDevice، toolboxDescriptor؛ equipment-release.js | انتخاب مدل از Toolbox و درج مدل صحیح |
| ترکیب کابین | composite-cabinet.js؛ index.html: cabinetDrop، insertCabinetDrop، cabinetFields | درج قطعات سازگار، ظرفیت و ترتیب و ظاهر مستقل |
| ذخیره و بازگشایی | index.html: saveAuto، saveLocal، validateRoomDocument | ذخیره، بازگشایی و تطبیق مدل، قطعات و اتصالات |
| Shortcuts | index.html: saveShortcutFromSelection، insertDrawingCopy | درج چندباره با شناسه‌های مستقل و حفظ اتصالات داخلی |
| سیم‌کشی | index.html: finishCable، portInfo | اتصال دو پورت و حفظ شناسه‌ها پس از بازگشایی |
| PDF/DXF | index.html: saveDrawingPdf و مسیر تولید DXF | خروجی هر دو قالب و تطبیق نقشه و سیم‌کشی |

وجود مسیرهای سورس و نام آزمون‌های مرتبط بررسی شد؛ عملکرد آن‌ها تأیید نشده است. موارد ۰۳ و ۰۴ طبق گزارش قبلی پیاده‌سازی شده‌اند؛ ۰۵ خارج از محدوده است. رفع ایرادهای مستقل طبق موارد ۰۷ به بعد انجام می‌شود. هیچ تغییر اجرایی سورس، Build یا Runtime Review در این مورد انجام نشده است. پذیرش نهایی با Runtime Reviewer است.
