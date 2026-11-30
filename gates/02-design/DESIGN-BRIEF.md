---
stage: 02-design
date: 2026-11-29
status: pass
owners: Design + Writer + PM
---

# DESIGN-BRIEF — midspot (S2 Design)

> **Quyết định thẩm mỹ cho `midspot` (Codex thực hiện `src/ui/*` + `src/styles/*`, Gemini kiểm định `LUẬT 13 · 13b · 15`):** Mở thẳng vào công cụ bản đồ ở `y = 0`, nhẹ mắt, rõ tương phản ngoài trời, đọc lướt được độ công bằng từng mốc chỉ trong 3 giây.

## 1. Ba tính từ thẩm mỹ & Ba thứ KHÔNG giống

| 3 tính từ thẩm mỹ | 3 thứ KHÔNG giống |
|---|---|
| **Sắc nét bản đồ** *(Crisp Cartographic)* — bảng màu ngọc lục bảo & than biển lấy cảm hứng từ bản đồ chỉ đường ngoài trời | **Không giống landing page SaaS** — cấm hero banner 100vh đẩy công cụ xuống dưới |
| **Gọn dứt khoát** *(Zero-Noise Utility)* — đưa ngay ô nhập mốc và nút tìm kiếm lên trên cùng | **Không giống UI AI tím-neon / card lồng card** — 0 badge trang trí vô nghĩa, 0 glassmorphism đục chữ |
| **Thân thiện Sài Gòn / Hà Nội** *(Warm Urban Daylight)* — chữ tiếng Việt có dấu thoáng, nút bấm vừa ngón cái | **Không giống app nhồi số sao giả** — tuyệt đối ẩn rating/giờ mở cửa khi chạy key Pro `$0` |

## 2. Hệ màu Light & Dark (`WCAG 2.2 AA` + `SC 1.4.11`)

- **Light (`Crisp Cartographic`):** Nền trang `#F6F7F5`, thẻ `#FFFFFF`, lớp nổi `#EEF1EE`; chữ chính `#11181C`, chữ phụ `#4E5A61`; màu nhấn tuyến đường `#0F766E` (chữ trắng `#FFFFFF` đạt `>= 5.4:1`), cảnh báo cầu/max-ETA `#C2410C`; 3 tầng viền `--rule: #E2E7E4`, `--rule-2: #CBD3CE`, `--rule-ui: #687773` (`>= 3.0:1` cho input và `:focus-visible`).
- **Dark (`Marine Charcoal`):** Nền trang `#0F1417`, thẻ `#161E22`, lớp nổi `#1E292E`; chữ chính `#EEF2F4`, chữ phụ `#9BA9B0`; nhấn chữ `#2DD4BF`, nút CTA đặc `#0F766E` (chữ trắng), cảnh báo `#FB923C`; viền nhập liệu `--rule-ui: #64747A` (`>= 3.0:1`). Mọi `oklch()`/`color-mix()` phải đứng sau 1 dòng fallback hex đặc.

## 3. Typography & Nhịp bố cục đa khung nhìn

- **Font duy nhất:** `Be Vietnam Pro` (`400`, `500`, `600`, `700`) + `font-variant-numeric: tabular-nums lining-nums` cho phút ETA và km (không thêm monospace thứ 3, không đặt `px` lên `html`/`:root`, tối đa 3 cỡ chữ thân bài, input `>= max(16px, 1rem)` chống iOS auto-zoom, 4 dải `line-height` cho dấu chồng tiếng Việt).
- **Desktop (`>= 1024px`):** Split-pane toàn màn hình (`100dvh`): cột điều khiển & danh sách quán bên trái (`400–440px`), Google Map (`Dynamic` hoặc `Maps Embed` `iframe`) tràn bên phải.
- **Mobile (`320–768px`):** Header gọn `<= 12% dvh`, bản đồ phía trên, bottom sheet thu/mở mượt bên dưới; dải category pill **1 hàng vuốt ngang** có mask mờ mép (cấm rớt tường đa dòng, cấm `...` cụt chữ); `0` chồng lấn (`<= 0.5px`), touch target `>= 44×44px`.

## 4. Chốt hướng giao diện & gỡ BYOK (2026-11-30)

- **Bỏ hẳn BYOK (`Quyết định 1/2`):** Gỡ nút/hộp thoại key riêng, `keyMode`, `hasByokKey`, `byokExtras` khỏi UI và `src/contracts/midspot.ts`.
- **Phương án A (`Quyết định 2/2`):** Bản đồ tràn toàn màn hình từ `y = 0` + sheet nổi bên trái trên desktop (`384px`, bo `16px`) và bottom sheet trên mobile; bỏ hẳn thanh masthead SaaS, bỏ thanh toolbar bản đồ phụ, bỏ card lồng card và nhãn ALL-CAPS, thay danh sách quán bằng hàng phân cách hairline phẳng kèm `Q1..Q6` và 1 dòng công bằng `Xa nhất X phút · chênh Y phút`.
- **Bài học link Google Maps (2026-11-30):** Tuyệt đối không gắn `cid=1000x`, `destination_place_id=mock-*`, hay ghép tên quán bịa vào số nhà ngẫu nhiên trong dữ liệu mẫu; địa điểm mẫu phải dùng quán thật đã kiểm toạ độ và `src/ui/googleMapsLinks.ts` phải tra theo `name + shortAddress + city` (chỉ truyền `destination_place_id` khi có Place ID thật `ChIJ...`) để cả `Xem Google Maps` lẫn `Chỉ đường` mở đúng quán.
- **Xác nhận UI/UX (2026-11-30):** Duy đã duyệt UI/UX Phương án A (bỏ BYOK) trên preview trực tiếp.
