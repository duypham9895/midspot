---
stage: 01-spec
date: 2026-11-29
status: pass
triage_level: Mức 0 (khi tuân thủ đủ 3 mục sàn dưới đây)
owner: Legal
reviewer: Same vendor, same priors — no external verifier ran.
---

# LEGAL-REVIEW — midspot (S1 Spec · Option B Pure Google Maps `$0/tháng`)

> **Lưu ý:** Agent không phải luật sư. Tài liệu này khoá các ràng buộc pháp lý cho kiến trúc **Phương án B (Pure Google Maps `$0/tháng`)** trước khi sang S2 Design và S3 Build.

## 1. Ba mục sàn bắt buộc kiểm trước khi sang S2 (`docs/departments.md` §Legal)

| # | Mục sàn | Trạng thái | Ràng buộc thi hành trong Spec & Code |
|---:|---|---|---|
| 1 | **Google Maps Platform ToS (`3.2.3`) & Asset bên thứ ba** | **Đạt nếu tuân thủ ranh giới Pure Google Maps** | **100% Pure Google:** Chỉ dùng `Google Maps JS API` hoặc `Maps Embed API` (`iframe`) để hiển thị bản đồ — **CẤM** pha trộn `MapLibre`/`OSM`/`Leaflet` cùng dữ liệu Google (`3.2.3(e)`). **CẤM** lưu tên quán, địa chỉ, `googleMapsUri`, `businessStatus`, hoặc ETA vào `Cloudflare KV`/DB (`3.2.3(b)` — chỉ `place_id` được giữ dài hạn và `lat/lng` tối đa `30` ngày). Giữ nguyên logo/attribution Google trên map. Mọi icon/font UI Codex dùng thêm ở S2/S3 phải ghi vào sổ giấy phép ở S3. |
| 2 | **Luật Bảo vệ dữ liệu cá nhân `91/2025/QH15` & NĐ `356/2025/NĐ-CP`** | **Giải bằng thiết kế (`Mức 0`)** | **CẤM** `navigator.geolocation` (NĐ `356/2025` Điều `4.1.h` xếp vị trí định vị là dữ liệu nhạy cảm, cắt miễn trừ hộ nhỏ ở Điều `41`). **CẤM** tạo tài khoản, cookie hay lưu log IP kèm chuỗi địa điểm tại Cloudflare Worker proxy (tránh kích hoạt chuyển dữ liệu cá nhân xuyên biên giới theo Luật `91/2025` Điều `20.1.c`). Nhãn UI hướng dẫn rõ người dùng chọn **quận/giao lộ/mốc công cộng**, không nhập địa chỉ nhà riêng. |
| 3 | **Rủi ro cá nhân Duy & Cổng thanh toán (`Duy, 2026-11-28`)** | **Chờ Duy xác nhận ở cổng S5** | Không mua tên miền cá nhân (`WHOIS`); chạy trên GitHub public + subdomain `workers.dev`. **Cổng Billing GCP:** Google Maps Platform yêu cầu gắn một Cloud Billing account hợp lệ mới kích hoạt được API key kể cả khi dùng trong hạn mức miễn phí `$0/tháng`. Trong S2/S3/S4 toàn bộ phát triển & QA chạy qua `?mock=1` (`0` đồng); trước S5 deploy live, Duy tự quyết định gắn billing kèm đặt cứng `Requests per day` (`QPD`) dưới trần miễn phí (`300`/`150`) hoặc chỉ xuất bản chế độ `Maps Embed` + `BYOK`. |

---

## 2. Tách 3 tầng: Đã xác minh | Vùng xám | Câu hỏi cho luật sư

| Sự kiện đã xác minh (có URL + trích dẫn) | Vùng xám | Câu hỏi cho luật sư |
|---|---|---|
| **Google Maps ToS `3.2.3(b)` & Specific Terms:** Cấm cache trừ `place_id` (dài hạn) và `lat/lng` tối đa `30` ngày; `3.2.3(e)` cấm dùng Google Places/Routes trên hoặc gần non-Google map ([Google Terms](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQFCqPi88mwD8EQhk1EmQrKaeHFKLx2GhFUE3wwBKd52nEeIQxjTdgfczZ1dVh0Z4ZJVns27TcAO-58CcRVVtntduYzkP-UOS5SZK6rLT4o8TxKN3Oyl8HehKD7npkEVyLL4mA==)). | Sử dụng `sessionStorage` phía trình duyệt để giữ tạm danh sách quán trong 15 phút khi người dùng đang xem thẻ có bị xem là cache hay chỉ là bộ nhớ render của phiên? | Không phát sinh nếu không cache trên server/KV/IndexedDB qua nhiều ngày. |
| **Places API (New) `places.googleMapsUri` & `businessStatus`:** Thuộc **Pro tier**, không kéo lên Enterprise như `rating` hay `openingHours` ([Data Fields](https://developers.google.com/maps/documentation/places/web-service/data-fields)). | Liệu khi gộp `places.googleMapsUri` cùng `places.id`, `places.location`, `places.formattedAddress` trong `FieldMask`, bậc tính phí có chắc chắn dừng ở Pro (`5.000` free/tháng) trên mọi endpoint Search? | Kiểm thử thực tế trên 1 key sandbox giới hạn `QPD = 10` trước S5 và đọc lại Billing SKU breakdown trong Cloud Console. |
| **Luật `91/2025/QH15` Điều `20(1)(c)` & NĐ `356/2025/NĐ-CP` Điều `4(1)(h)` + `41`:** Vị trí định vị cá nhân là dữ liệu nhạy cảm; dùng nền tảng ngoài lãnh thổ VN xử lý dữ liệu cá nhân thu tại VN tính là chuyển dữ liệu xuyên biên giới ([Luật 91/2025](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQHAfattBII9nXjzQO8TNI8UT_YQUqge6Ik3NfpuZg4ldil9uLceCqcxpz6GHdY4MQcS8TO0fzuGNoL23TdlqsrvkX2MQiclE-IaiGKeTDlLgU3vaI4Fm60ahN1O6l6hSydcy6zXJxEu7PIGFcYgWgH636i1NF-TsG6DvNpNbXeuwcRJ-plLkGZSCAOoZQEMutRn0kKB2OUOz4fs)). | Khi người dùng không dùng GPS mà tự gõ một địa chỉ cụ thể của bạn bè (ví dụ số nhà riêng) vào ô Autocomplete rồi gửi qua Cloudflare Worker proxy sang Google API Mỹ, việc proxy không lưu log có đủ loại trừ nghĩa vụ lập hồ sơ `CTIA` trong `60` ngày hay không? | Nếu mở rộng từ "mốc công cộng" sang lưu tên + địa chỉ nhà riêng từng thành viên trên server, cần tham vấn luật sư về hồ sơ `CTIA` trước khi thu thập. |

---

## 3. Chưa xác minh được

- **Chưa kiểm chứng trực tiếp** trên Google Cloud Console tài khoản của Duy xem `Maps Embed API` (`search` mode) có hiển thị mượt và rõ tên quán trên màn hình `320px` hay không khi không dùng `Dynamic Maps`.
- **Chưa đối chiếu toàn văn bản PDF/HTML gốc** của NĐ `356/2025/NĐ-CP` trên `vbpl.vn` / `congbao.chinhphu.vn` (đã xác minh qua `chinhphu.vn` và báo chính thống; không dùng `hethongphapluat.com`).
