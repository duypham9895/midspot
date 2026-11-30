---
stage: 02-design
date: 2026-11-30
status: pass
owners: Design + Writer + PM
reviewer: Same vendor, same priors — no external verifier ran.
---

# DESIGN-SPEC — midspot (S2 Design)

> **Quyết định khoá giao diện (`2026-11-30`):** Duy duyệt **Phương án A** (Bản đồ tràn màn hình từ `y = 0` + sheet nổi bên trái trên desktop, bottom sheet trên mobile) và **bỏ hẳn BYOK**. Toàn bộ `src/ui/*` giữ sạch thẩm mỹ này để S3 Build chỉ nối `src/core/*` và `src/adapters/*` qua hợp đồng `src/contracts/midspot.ts`.

## 1. Hướng bố cục & Không gian bản đồ (Phương án A)

- **Desktop (`>= 1024px`):** Bản đồ tràn toàn khung `100dvh` từ `y = 0`; sheet nổi cố định bên trái (`384px`, bo `16px`, `top/left/bottom: 14px`, `--shadow-sheet`). `VietmapMap` dùng `fitBounds` bù padding trái `424px` để ghim mốc `1..N`, ghim quán `Q1..Q6` và các tuyến đường luôn nằm trọn trong phần bản đồ mở bên phải.
- **Mobile (`<= 1023px`):** Bản đồ phía trên (`clamp(176px, 23dvh, 240px)`), bottom sheet bên dưới (`border-block-start: 1px solid var(--rule)`, grab handle `36×4px`, nút thu/hiện bản đồ). Ở `390×844` trạng thái `idle`, nút CTA `Tìm điểm hẹn` kết thúc tại `y = 580px` (nằm trọn trong màn đầu).
- **Khử mùi AI (`anti-ai-ui` + `gemini-frontend-design`):** Bỏ hẳn thanh masthead SaaS, bỏ thanh toolbar bản đồ phụ, bỏ card lồng card và nhãn ALL-CAPS; danh sách quán phân cách bằng hairline `1px solid var(--rule)`, một dòng công bằng sentence-case (`Xa nhất X phút · chênh Y phút`) dùng `tabular-nums`.

## 2. Hệ màu & Typography (`src/styles/tokens.css`)

- **Light:** Nền bản đồ `#eef1ed`, nền sheet `#ffffff`, nền phụ `#f3f5f4`, chữ chính `#14181a`, chữ phụ `#555f66`, nhấn `#0e6b63`, nút CTA `#14181a` (`#ffffff`), cảnh báo `#b45309`, viền input `--rule-ui: #687378` (`>= 3:1`).
- **Dark:** Nền sheet `#161a1d`, nền phụ `#1f2529`, chữ chính `#eef2f4`, chữ phụ `#9aa5ab`, nhấn `#2dd4bf`, nút CTA `#eef2f4` (`#14181a`), cảnh báo `#fb923c`, viền input `--rule-ui: #68757c` (`>= 3:1`). Fallback hex đặc luôn đứng trước `color-mix()`.
- **Font:** Duy nhất `Be Vietnam Pro` kèm fallback hệ thống và `tabular-nums lining-nums` cho phút ETA, khoảng cách km và chỉ số `Q1..Q6`.

## 3. 7 Trạng thái UI & 13 `MIDSPOT_TEST_IDS` khoá cứng

- **7 trạng thái (`?mock=1&state=...`):** `idle`, `typing`, `loading`, `empty`, `success`, `error`, `quota_fallback` (đã bỏ `byok`).
- **13 `data-testid` (`src/contracts/midspot.ts`):** `origin-input`, `origin-chip`, `category-pill-<id>`, `find-midpoint-btn`, `exact-eta-btn`, `map-canvas`, `venue-card`, `eta-breakdown`, `copy-zalo-btn`, `open-gmaps-btn`, `empty-state`, `error-state`, `quota-fallback-banner`.

## 4. Kiểm định Responsive, A11y & Outbound Maps (`LUẬT 13 · 13b · 15`)

- **Ma trận Playwright 8 khung nhìn (`320×568`, `362×740`, `390×844`, `768×1024`, `820×1180`, `1024×768`, `1440×900`, `667×375`) × Light/Dark:** `0px` tràn ngang, `0` chồng lấn sibling (idle & hover), `0` nút/link/input `< 44px`, focus sau khi bấm tìm chuyển về `#results-title` hoặc `#search-feedback`.
- **Công cụ xưởng:** `vibe-check.sh .` (0 lỗi, 0 cảnh báo) và `check-anti-ai-ui.py .` (0 vi phạm).
- **Link Google Maps (`src/ui/googleMapsLinks.ts`):** Địa điểm mẫu dùng quán thật đã kiểm toạ độ (`Okkio`, `The Workshop Coffee`, `Sori Cafe & More`), tạo link theo `name + shortAddress + city` và chỉ gắn `destination_place_id` khi có Place ID thật (`ChIJ...`); cả 3 quán đều mở đúng trang `/maps/place/...` và chỉ đường trên Google Maps.

## 5. T2 Cross-Dept Review (SWE & QA)

- **Câu hỏi từ Phòng SWE:** *"Khi S3 nối `src/core/*` và `src/adapters/*` thay cho `src/main.tsx`, làm sao giữ nguyên ranh giới giao diện Phương án A mà không sửa nhầm `src/ui/*`?"*
  **Trả lời:** Toàn bộ UI chỉ nhận `state: MidspotViewState` và `actions: MidspotActions` từ `src/contracts/midspot.ts`, còn định dạng link Google Maps dùng chung `src/ui/googleMapsLinks.ts`. S3 chỉ cần thay handler trong `src/main.tsx` và điền `googleMapsUri` / `placeId` thật từ Places Pro.
- **Câu hỏi từ Phòng QA:** *"Làm sao kiểm tra hồi quy giao diện và SKU khi chưa gắn Google Maps API key thật ở S2?"*
  **Trả lời:** Bộ `?mock=1` bao phủ đủ 7 trạng thái UI với `tests/contract.test.mjs` khoá cứng `PRO_ALLOWED_PLACE_FIELDS`, giới hạn `<= 20` phần tử Route Matrix, `0` `navigator.geolocation` và `0` placeholder `cid`/`mock-` trong link ngoài. Kiểm thử WebView Zalo 320px thực tế thực hiện tiếp ở S4.

## Chưa xác minh được

- Chưa kiểm tra hiển thị `Maps Embed` và `navigator.clipboard` trực tiếp trên WebView Zalo `320px` thật (chuyển sang S4 QA).
- Chưa nối adapter Google Places Pro / Route Matrix Essentials thật (thuộc phạm vi S3 Build).
- Chưa có người thật ngoài hệ thống kiểm tra thủ công (`Same vendor, same priors — no external verifier ran.`).
