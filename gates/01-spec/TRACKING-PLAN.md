---
stage: 01-spec
date: 2026-11-29
status: pass
owner: Data
---

# TRACKING-PLAN — midspot (S1 Spec)

> Thiết kế tuân thủ tuyệt đối `docs/data.md` và `LEGAL-SCREEN.md`: **không cookie, không script tracking bên thứ ba, không thu toạ độ/địa chỉ thô hay IP vào bảng thống kê.**

## 1. Kiến trúc thu thập sự kiện (`$0/tháng`, chống EasyPrivacy & ITP)

- **Origin & Endpoint:** Phục vụ app và endpoint trên **cùng một origin** `midspot.<account>.workers.dev` (tách riêng subdomain khỏi mọi app Vibe khác).
- **Đường dẫn trung tính:** `POST /v1/pulse` (tuyệt đối **CẤM** đặt tên `/collect`, `/event`, `/track`, `/beacon`, `/metrics`, `/api/event`).
- **Nhịp gửi:** Gom event trong bộ nhớ phiên và gửi một lần khi trình duyệt ẩn/chuyển tab (`visibilitychange` chuyển sang `hidden`, dùng `fetch('/v1/pulse', { method: 'POST', keepalive: true })`) — không bắn heartbeat theo giây.
- **Lưu trữ nóng (`Workers Analytics Engine`):** Miễn phí `100.000` điểm ghi/ngày, giữ `3` tháng. Mọi truy vấn đọc bắt buộc dùng `sum(_sample_interval)`, không dùng `count()`.
- **Vệ sinh PII (`Mức 0`):** Payload chỉ chứa tên event, mã loại quán, số lượng mốc (`origin_count`, số nguyên `2..10`), nguồn mốc (`preset` / `url` / `autocomplete`), cờ chế độ (`shared` / `byok` / `embed`), và nhóm thiết bị (`mobile` / `desktop`). **Cấm gửi tên quận, chuỗi tìm kiếm tuỳ chỉnh, địa chỉ, toạ độ `lat/lng`, hoặc User-Agent thô.**

## 2. Hợp đồng tên Event (Bất biến — chỉ thêm dòng có ngày nếu đổi nghĩa)

| Ngày khoá | Tên event (`PulseEventName`) | Khi nào kích hoạt | Thuộc tính được phép (`no PII`) |
|---|---|---|---|
| 2026-11-29 | `session_started` | Tải xong giao diện chính (1 lần/phiên) | `viewport_tier` (`sm`/`md`/`lg`), `key_mode` (`shared`/`byok`) |
| 2026-11-30 | `session_started` | Tải xong giao diện chính (1 lần/phiên, cập nhật sau Quyết định 1/2 bỏ BYOK) | `viewport_tier` (`sm`/`md`/`lg`) — bỏ thuộc tính `key_mode` |
| 2026-11-29 | `origins_ready` | Danh sách đạt `>= 2` mốc lần đầu trong phiên | `origin_count`, `zero_api_count` |
| 2026-11-29 | `midpoint_searched` | Người dùng bấm nút tìm quán ở giữa | `origin_count`, `category_id`, `map_mode` (`dynamic`/`embed`) |
| 2026-11-29 | `exact_eta_checked` | Người dùng chủ động bấm **"Đo ETA chính xác"** | `matrix_elements` (tối đa `20`), `reduced_from_n` (`true`/`false`) |
| 2026-11-29 | `zalo_card_copied` | Bấm **"Copy thẻ gửi nhóm"** thành công (hoặc mở hộp copy tay) | `method` (`clipboard`/`manual`), `venue_count` |
| 2026-11-29 | `gmaps_dir_opened` | Bấm mở Google Maps (`Xem quán` hoặc `Chỉ đường`) | `action` (`place`/`directions`), `rank_index` (`1..6`) |
| 2026-11-29 | `quota_fallback_triggered` | Hệ thống chuyển sang chế độ `Maps Embed` do chạm trần `QPD` / IP limit | `reason` (`worker_ip_cap`/`google_qpd`/`turnstile`) |

## 3. Kế hoạch xác minh tại S4

- S4 `EVENT-VERIFICATION` (tạo ở S4) bắt buộc dùng Playwright kiểm Network tab xác nhận `POST /v1/pulse` phát đi đúng lúc `visibilitychange -> hidden`, HTTP `200/204`, payload `0` trường vị trí/địa chỉ cá nhân, và đối chiếu số liệu xuất hiện trên Workers Analytics Engine (`sum(_sample_interval)`).
