---
stage: 00-discovery
date: 2026-11-29
status: pass
triage_level: Mức 0 (nếu giữ kiến trúc stateless / mốc công cộng, không thu GPS & không tài khoản)
reviewer: Same vendor, same priors — no external verifier ran.
---

# LEGAL-SCREEN — midspot (S0 Discovery)

> **Lưu ý:** Agent không phải luật sư. Tài liệu này sàng lọc sàn pháp lý ở cổng S0 để **giải bằng thiết kế** trước khi viết code, dựa trên các nguồn đã kiểm chứng và tách rõ vùng xám.

## 1. Sàng lọc 3 mục sàn (`docs/departments.md` §Legal)

| # | Mục sàn | Trạng thái | Kết luận & Ràng buộc thiết kế bắt buộc |
|---:|---|---|---|
| 1 | **Giấy phép API & asset bên thứ ba** | **Đạt nếu tuân thủ ranh giới stack** | **CẤM** vẽ dữ liệu `Google Places` hoặc `Routes` lên nền bản đồ không phải Google (`MapLibre`/`OSM`) theo Google Maps ToS `3.2.3(e)`. **CẤM** cache tên quán, rating, giờ mở cửa, ETA của Google vào Cloudflare KV/DB (`3.2.3(b)`; chỉ `place_id` được cache dài hạn, `lat/lng` tối đa `30` ngày). Nếu dùng `OpenStreetMap` + `MapLibre` + `Valhalla`, bắt buộc gắn attribution `© OpenStreetMap contributors` (ODbL) và mở chỉ đường sang Google Maps bằng outbound URL (`google.com/maps/dir/?api=1&...`). |
| 2 | **Dữ liệu cá nhân VN (`Luật 91/2025/QH15` & `NĐ 356/2025/NĐ-CP`)** | **Giải bằng thiết kế (`Mức 0`)** | Nghị định `356/2025/NĐ-CP` Điều `4(1)(h)` (hiệu lực `01/01/2026`) xếp **vị trí cá nhân xác định qua dịch vụ định vị** là dữ liệu cá nhân nhạy cảm, làm mất miễn trừ cho doanh nghiệp nhỏ/siêu nhỏ (Điều `41`); Luật `91/2025/QH15` Điều `20(1)(c)` coi việc xử lý qua nền tảng đặt ngoài lãnh thổ VN (như Cloudflare Workers hay API Google tại Mỹ) là chuyển dữ liệu xuyên biên giới (đòi hồ sơ đánh giá tác động trong `60` ngày). **Giải pháp thiết kế bắt buộc:** bỏ `navigator.geolocation` (GPS định vị cá nhân), bỏ tài khoản và bỏ lưu/chuyển vị trí cá nhân qua proxy — người dùng chỉ chọn **mốc công cộng / quận / giao lộ** trên trình duyệt. |
| 3 | **Lộ thông tin cá nhân của Duy** | **Đạt** | `v1` phát hành qua repo public + subdomain miễn phí (`Pages`/`Vercel`), không mua tên miền đứng tên cá nhân (WHOIS), không trang liên hệ công khai thông tin cá nhân, không tài khoản thu tiền. |

---

## 2. Bảng tách 3 tầng: Đã xác minh | Vùng xám | Câu hỏi cho luật sư

| Sự kiện đã xác minh (có URL + trích dẫn) | Vùng xám | Câu hỏi cho luật sư |
|---|---|---|
| **ToS `3.2.3(e)` cấm trộn bản đồ:** *"Customer will not (i) display or use Places content on a non-Google Map... or (iii) link a Google Map to non-Google Maps Content or a non-Google Map."* ([Google Maps Terms](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQFCqPi88mwD8EQhk1EmQrKaeHFKLx2GhFUE3wwBKd52nEeIQxjTdgfczZ1dVh0Z4ZJVns27TcAO-58CcRVVtntduYzkP-UOS5SZK6rLT4o8TxKN3Oyl8HehKD7npkEVyLL4mA==)) | Nếu hiển thị quán từ Google Places dưới dạng danh sách chữ thuần (không vẽ lên bản đồ OSM) có bị coi là *"near a non-Google Map"* nếu cùng màn hình có `MapLibre` không? (Chỉ có `Places UI Kit` có điều khoản miễn trừ riêng). | Nếu muốn dùng lại Google Places/Routes sau này, có bắt buộc dùng 100% `Google Maps JS` / `Maps Embed` cho toàn bộ trang có map không? |
| **ToS `3.2.3(b)` & Service Terms giới hạn cache:** Cấm cache trừ `place_id` (lưu dài hạn) và `lat/lng` tối đa `30 consecutive calendar days` ([Specific Terms](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQF609oN3sOYyLZH5vVaWuuItQLhfmBtrSJZlLTo4Gvpu7y5WD80iGOxdzTigHpUHWXtjs6M7h606cVMCPiiWvyfroImEb36GtdsTcl9njRMbOcP-48QDIfDLZhLgeysMGBotmfx5rf5Mjqk16ccwU2RTsz1JxJniok_vZw9fUbdXT8aBuQhl5asnw==)). | Mức độ rủi ro khi trình duyệt tự giữ state kết quả trong `sessionStorage` vài phút trong khi người dùng xem danh sách. | — |
| **VN Luật `91/2025/QH15` & `NĐ 356/2025/NĐ-CP` (01/01/2026):** Định nghĩa vị trí từ dịch vụ định vị là dữ liệu nhạy cảm (`NĐ 356` Điều `4.1.h`), loại miễn trừ hộ nhỏ (`Điều 41`), và tính xử lý trên nền tảng ngoài lãnh thổ là chuyển dữ liệu xuyên biên giới (`Điều 20.1.c`) ([Luật 91/2025](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQHAfattBII9nXjzQO8TNI8UT_YQUqge6Ik3NfpuZg4ldil9uLceCqcxpz6GHdY4MQcS8TO0fzuGNoL23TdlqsrvkX2MQiclE-IaiGKeTDlLgU3vaI4Fm60ahN1O6l6hSydcy6zXJxEu7PIGFcYgWgH636i1NF-TsG6DvNpNbXeuwcRJ-plLkGZSCAOoZQEMutRn0kKB2OUOz4fs)). | Khi không dùng GPS mà người dùng tự gõ tên địa điểm của **người thứ hai** lên trình duyệt rồi gửi qua URL hash hoặc API ngoài VN, có bị xem là xử lý dữ liệu vị trí cá nhân của bên thứ ba không (hay chỉ dừng ở toạ độ công cộng không gắn danh tính)? | Nếu chuyển từ "mốc công cộng trên client" sang "link phòng nhóm có lưu hoặc gửi toạ độ nhà riêng qua Cloudflare Workers", có buộc phải nộp hồ sơ đánh giá tác động chuyển dữ liệu ra nước ngoài (`CTIA`) trong `60` ngày lên Bộ Công an không? |

---

## 3. Chưa xác minh được

- **Phương pháp này không tìm thấy** toàn văn PDF/HTML gốc có lớp text của Nghị định `356/2025/NĐ-CP` trên `vbpl.vn` / `congbao.chinhphu.vn` trong sandbox (đã đối chiếu qua nguồn chính thức `chinhphu.vn` và báo chí trong nước; không dùng `hethongphapluat.com`).
- **Chưa xác minh được** liệu điều khoản `Maps Service Specific Terms` bản 2026 có thay đổi đánh số tiểu mục của `3.2.3(b)` / `3.2.3(e)` theo khu vực hay không, và liệu `Places UI Kit` có đủ để thay thế luồng lọc danh sách quán mà không cần `Maps JS API` hay không.
