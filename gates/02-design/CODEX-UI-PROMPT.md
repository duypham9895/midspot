# Prompt gửi Codex — Thiết kế & Dựng giao diện Web UI/UX cho `midspot`

> Copy toàn bộ phần bên dưới dấu gạch ngang gửi cho Codex (đặt workspace tại `/Users/edwardpham/Documents/Programming/Vibe/midspot`).

---

## 1. Bối cảnh sản phẩm & Mục tiêu giao diện

Hãy thiết kế và dựng toàn bộ giao diện Web/PWA cho **Midspot**: công cụ giúp người chủ xị tại TP.HCM hoặc Hà Nội nhập `2–10` mốc khu vực xuất phát (quận, giao lộ, điểm hẹn công cộng), tìm vùng/quán ở giữa công bằng theo thời gian di chuyển qua cầu sông (`Cafe`, `Ăn uống`, `Trà sữa · Ngọt`, `Bar · Pub`, `Làm việc · Học`, `Công viên`, `Phim · Hát`, hoặc từ khoá tuỳ chỉnh), so sánh độ công bằng từng người, copy thẻ tóm tắt thả vào nhóm chat Zalo/Messenger, và mở chỉ đường Google Maps 1 chạm.

Đặc thù bắt buộc của dự án (Pure Google Maps `$0/tháng`, `Mức 0` pháp lý):
- **Không đăng nhập, không tài khoản, không xin GPS (`navigator.geolocation`)** — mọi người dùng chỉ chọn mốc công cộng.
- **Không số sao giả (`4.5★`) hay nhãn `"Đang mở cửa"`** ở chế độ key mặc định (`state.keyMode === 'shared'`), vì API miễn phí dùng bậc Pro (`places.googleMapsUri`, `places.businessStatus`) không gọi trường Enterprise. Các thông tin `byokExtras` chỉ hiển thị khi `state.keyMode === 'byok'` và `venue.byokExtras` có dữ liệu thật.
- **Có chế độ fallback sang Google Maps Embed (`iframe`)** khi hết hạn mức miễn phí ngày.

---

## 2. Cách chạy thử & Ranh giới file (QUAN TRỌNG để Gemini tiếp quản sau đó)

Repo đang dùng Vite + React 19 + TypeScript tại `/Users/edwardpham/Documents/Programming/Vibe/midspot`.
Trước khi sửa code, tạo nhánh phụ `ui/codex-s2` từ nhánh hiện tại `spec/s2-design` (tuyệt đối không chạm `main`).

Chạy preview ngay bằng:
```bash
npm install
npm run dev
```
Mở trình duyệt kèm query `?mock=1&state=<tên_trạng_thái>` để kiểm tra đủ **8 trạng thái UI**:
`idle`, `typing`, `loading`, `empty`, `success`, `error`, `quota_fallback`, `byok`.

### Phân quyền sửa file (bắt buộc tuân thủ)
- **Codex ĐƯỢC PHÉP sửa và tạo mới:**
  - `src/ui/*` (thay thế/nâng cấp `src/ui/MidspotShell.tsx` và tách các component con sạch sẽ, mỗi file `<= 800` dòng; điểm vào bắt buộc vẫn là `export function MidspotShell({ state, actions }: MidspotShellProps)`).
  - `src/styles/tokens.css` và `src/styles/app.css`.
  - Icon SVG nội tuyến tự viết trong `src/ui/*` (`stroke-width="1.75"`, `stroke-linecap="round"`, `stroke-linejoin="round"`).
- **Codex TUYỆT ĐỐI KHÔNG sửa:**
  - `src/contracts/midspot.ts` (hợp đồng TypeScript & `MIDSPOT_TEST_IDS`)
  - `src/mocks/midspotFixtures.ts`
  - `src/main.tsx`
  - `PIPELINE.md`, `gates/*`, `tests/*`, `legal/licences.json`
- **Cấm cứng trong `src/ui/*`:** Không gọi `fetch()`, không import thư viện bản đồ ngoài Google (`maplibre`, `leaflet`, `osm`), không gọi `navigator.geolocation`, không lưu/nhúng bất kỳ API key nào. Nếu cần thêm package/font/icon bên ngoài, **không tự thêm lặng lẽ** — ưu tiên SVG tự viết và `Be Vietnam Pro` đã có sẵn; nếu thật sự thêm thì phải ghi rõ tên + URL + giấy phép ở cuối báo cáo.

---

## 3. Hướng thẩm mỹ, Màu sắc & Bố cục (`DESIGN-BRIEF.md`)

### Phong cách cốt lõi
- **3 tính từ:** *Sắc nét bản đồ (Crisp Cartographic)* · *Gọn dứt khoát (Zero-Noise Utility)* · *Thân thiện Sài Gòn/Hà Nội (Warm Urban Daylight)*.
- **Mở thẳng vào công cụ (`y = 0`):** Tuyệt đối **không** làm hero banner tiếp thị 100vh đẩy ô nhập mốc xuống dưới.
- **Chống mùi AI:** Không gradient tím–neon, không glassmorphism làm mờ chữ, không card lồng card (`.card .card`), không nút emoji thô (`📍★🚀✨`), không lộ chữ kỹ thuật nội bộ / PRD leak lên giao diện người dùng.

### Bảng màu Light + Dark (đạt WCAG 2.2 AA `>= 4.5:1` và viền input `SC 1.4.11 >= 3.0:1`)
Giữ và mở rộng bộ token trong `src/styles/tokens.css` (mọi `oklch()`/`color-mix()` bắt buộc đứng sau 1 dòng hex fallback đặc):
- **Light (`Crisp Cartographic`):** `--bg-canvas: #f6f7f5`, `--bg-surface: #ffffff`, `--bg-elevated: #eef1ee`, `--fg-primary: #11181c`, `--fg-muted: #4e5a61`, `--accent: #0f766e`, `--accent-strong: #0d5e58`, `--warn: #c2410c`, `--danger: #b91c1c`, `--rule: #e2e7e4`, `--rule-2: #cbd3ce`, `--rule-ui: #687773`.
- **Dark (`Marine Charcoal`):** `--bg-canvas: #0f1417`, `--bg-surface: #161e22`, `--bg-elevated: #1e292e`, `--fg-primary: #eef2f4`, `--fg-muted: #9ba9b0`, `--accent: #2dd4bf`, `--accent-strong: #0f766e`, `--warn: #fb923c`, `--danger: #f87171`, `--rule: #232f35`, `--rule-2: #314149`, `--rule-ui: #64747a`.
- Nút đổi theme Sáng/Tối ở header cập nhật `document.documentElement.setAttribute('data-theme', ...)` + `localStorage.setItem('midspot-theme', ...)` + `<meta name="color-scheme">` đồng bộ ngay tức thì.

### Typography tiếng Việt (`U+1EA0–U+1EF9`)
- Dùng duy nhất họ chữ `Be Vietnam Pro` đã khai báo ở `index.html`; mọi số phút/km dùng `font-variant-numeric: tabular-nums lining-nums` (không thêm font monospace thứ 3).
- **Không** đặt `font-size` bằng `px` trên `html` hay `:root`. Tối đa 3 cỡ chữ thân bài (`--text-heading`, `--text-body`, `--text-sm`); mọi `<input>`/`<textarea>`/`<select>` bắt buộc `font-size: max(16px, 1rem)` để iOS Safari không tự zoom.
- Giữ 4 dải `line-height` thoáng cho dấu chồng tiếng Việt: pill/nút 1 dòng (`1.0–1.2`), tiêu đề lớn (`1.15–1.18`), tiêu đề thẻ (`1.25–1.38`), văn bản (`1.62–1.72`).

### Kiến trúc bố cục theo khung nhìn
1. **Desktop (`>= 1024px`):** Split-pane `100dvh`:
   - Cột trái (`400–440px`, cuộn độc lập): header gọn + khu nhập mốc + dải loại địa điểm + nút hành động + danh sách tối đa `6` quán kết quả.
   - Khung phải (`1fr`, tràn chiều cao): sân khấu bản đồ (`data-testid="map-canvas"`). Khi `state.mapMode === 'dynamic'`, dựng một canvas bản đồ trực quan sạch sẽ (trong chế độ `?mock=1` hiển thị rõ các pin mốc xuất phát, vùng giao điểm, badge cảnh báo nếu `midpoint.crossesMajorRiver`, và pin các quán ứng viên có tương tác chọn synced với `state.selectedVenueId`, sẵn sàng thay bằng Google Maps JS instance ở S3); khi `state.mapMode === 'embed'` và `state.midpoint`, render `<iframe title="Google Maps Embed" src={state.midpoint.embedSearchUrl} ... />` thật.
2. **Mobile (`320–768px`) & Tablet (`768–1023px`):**
   - Header dính cực gọn `<= 12% dvh` (dưới `68px` ở `320×568`): wordmark `midspot`, nút chuyển thành phố `TP.HCM / Hà Nội`, nút đổi theme Sáng/Tối, nút `BYOK`.
   - Khung bản đồ nằm phía trên, vùng nhập & kết quả nằm gọn phía dưới hoặc dạng bottom-sheet đóng/mở (`actions.onToggleMobileSheet`), ưu tiên nút bấm chính trong tầm ngón cái.
   - Dải preset mốc & dải `PLACE_CATEGORIES`: **1 hàng vuốt ngang** (`flex-wrap: nowrap; overflow-x: auto; scrollbar-width: none`) kèm mask mờ mép — **CẤM** rớt tường đa dòng và **CẤM** `text-overflow: ellipsis` (`...`) cắt cụt chữ trên nút chạm/tab.

---

## 4. Chi tiết nghiệp vụ, 8 trạng thái & Hợp đồng `actions` / `data-testid`

1. **Khu nhập `2–10` mốc (`LIMITS.MIN_ORIGINS`..`LIMITS.MAX_ORIGINS`):**
   - Dòng nhắc rõ: *"Chọn quận, giao lộ hoặc mốc gần bạn — không cần nhập địa chỉ nhà riêng."* Tuyệt đối **0 nút GPS**.
   - Ô nhập `data-testid="origin-input"` gọi `actions.onTypeAutocomplete(val)` (khi gõ tiếng Việt VNI/Telex **phải kiểm tra `!e.nativeEvent.isComposing`** trước khi xử lý `Enter`); nếu dán URL có `http` và bấm Enter (hoặc paste hợp lệ) thì gọi `actions.onPasteMapsUrl(val)`.
   - Khi `state.autocompleteSuggestions.length > 0` (trạng thái `typing`), hiện danh sách gợi ý kẹp an toàn trong viewport (`max-height: min(42dvh, 280px)`), bấm chọn gọi `actions.onSelectSuggestion(origin)`.
   - Dải chọn nhanh từ `CURATED_PRESETS[state.city]` gọi `actions.onAddOriginPreset(p.id)` (làm mờ hoặc đánh dấu đã chọn nếu đã có trong `state.origins`).
   - Danh sách chip đã chọn (`data-testid="origin-chip"`): bấm nút xoá gọi `actions.onRemoveOrigin(o.id)` (touch target `>= 44×44px`).
2. **Chọn loại địa điểm (`PLACE_CATEGORIES`):**
   - Render 8 pill từ `PLACE_CATEGORIES`, mỗi nút gắn `data-testid={`category-pill-${cat.id}`}` và `aria-pressed={state.selectedCategory === cat.id}`.
   - Khi `state.selectedCategory === 'custom'`, hiện ô nhập từ khoá gọi `actions.onChangeCustomQuery`.
3. **Nút hành động chính & Đo ETA chính xác:**
   - Nút `data-testid="find-midpoint-btn"` disabled khi `state.origins.length < 2`; bấm gọi `actions.onSearchMidpoint()`. Khi `state.status === 'loading'`, hiển thị skeleton/spinner giữ nguyên chiều cao (không nhảy layout `CLS`).
   - Khi có kết quả (`state.venues.length > 0`), hiện nút **"Đo ETA chính xác"** (`data-testid="exact-eta-btn"`) gọi `actions.onCheckExactEta()`. Nếu `state.exactEtaReducedFromCount !== null`, hiện nhãn phụ rõ ràng `"Đo đại diện 5/${state.exactEtaReducedFromCount} mốc biên"`.
4. **Thẻ quán kết quả (`data-testid="venue-card"`):**
   - Hiển thị: tên quán, địa chỉ ngắn, cảnh báo nếu `businessStatus === 'CLOSED_TEMPORARILY'`, chỉ số công bằng nổi bật (`Xa nhất ${venue.maxMinutes} phút · Chênh ${venue.spreadMinutes} phút`), và khối `data-testid="eta-breakdown"` liệt kê thời gian + khoảng cách từ từng `eta` trong `venue.etas` (đánh dấu người đi xa nhất).
   - Nếu `state.keyMode === 'byok'` và có `venue.byokExtras`, mới hiển thị dòng rating / trạng thái mở cửa; nếu không có thì **ẩn hoàn toàn**.
   - Hai hành động outbound trên mỗi thẻ: **"Chỉ đường"** (`data-testid="open-gmaps-btn"`, `href={venue.directionsUrl}`, gọi `actions.onOpenGoogleMaps(venue, 'directions', idx + 1)`) và **"Xem giờ & đánh giá"** (`href={venue.googleMapsUri}`, gọi `actions.onOpenGoogleMaps(venue, 'place', idx + 1)`).
5. **Copy thẻ gửi nhóm (`data-testid="copy-zalo-btn"`):**
   - Bấm gọi `await actions.onCopyZaloSummary()`. Nếu trả về `'clipboard'`, báo toast/trạng thái *"Đã copy thẻ kèo gửi Zalo"*. Nếu trả về `'manual_fallback'` (khi WebView Zalo/Messenger chặn clipboard), mở hộp `<textarea readOnly>` chọn sẵn toàn bộ `state.zaloSummaryText` để người dùng tự copy tay.
6. **Các trạng thái đặc biệt & BYOK `<dialog>`:**
   - `empty`: `data-testid="empty-state"` kèm gợi ý đổi loại địa điểm.
   - `error`: `data-testid="error-state"` hiển thị `state.error.messageVi` + nút chuyển nhanh sang Embed nếu `recoverableToEmbed`.
   - `quota_fallback`: `data-testid="quota-fallback-banner"` giải thích nhẹ nhàng đã chạm hạn mức miễn phí hôm nay, đang xem bản đồ `Maps Embed ($0)`, kèm nút mở thẳng Google Maps Search hoặc mở hộp nhập `BYOK`.
   - Nút `data-testid="byok-toggle-btn"` mở `<dialog>` gọn gàng (dùng `@starting-style` + `Escape` đóng + trả focus về nút mở) cho phép nhập hoặc xoá API key cá nhân (`actions.onSetByokKey`), ghi rõ key chỉ giữ trong `sessionStorage` của tab này.

---

## 5. Danh sách `data-testid` bắt buộc (khớp `MIDSPOT_TEST_IDS`)

Không đổi tên bất kỳ `data-testid` nào sau đây:
`origin-input`, `origin-chip`, `category-pill-<slug>`, `find-midpoint-btn`, `exact-eta-btn`, `map-canvas`, `venue-card`, `eta-breakdown`, `copy-zalo-btn`, `open-gmaps-btn`, `empty-state`, `error-state`, `quota-fallback-banner`, `byok-toggle-btn`.

---

## 6. Ràng buộc kỹ thuật CSS / A11y / Responsive (`LUẬT 13 · 13b · 15`)

- `0px` tràn ngang (`documentElement.scrollWidth <= innerWidth`) ở cả 7 khung nhìn (`320×568`, `362×1218`, `390×844`, `768×1024`, `820×1180`, `1024×768`, `1440×900`) và `667×375` landscape, ở cả Light và Dark.
- `0` chồng lấn cặp phần tử sibling (`<= 0.5px`) cả lúc đứng yên và khi hover; khoảng hở thị giác giữa các khối/nút xếp dọc `>= 12px`; mọi quy tắc `@media (hover: hover) and (pointer: fine)` phải đặt **SAU** các `@media` bố cục responsive để không làm lệch viền 4 cạnh khi hover.
- Touch target mọi nút/chip/link hành động `>= 44×44px` trên thiết bị chạm; `:focus-visible` rõ nét `>= 2px` độ tương phản `>= 3:1` (cấm xoá outline không thay thế).
- Cấm `transition: all`, cấm `will-change: all`, cấm `overflow-clip-margin`, cấm `100vw`, cấm `* { transition-duration: 0.01ms !important }`. Tôn trọng `prefers-reduced-motion: reduce` có chọn lọc.

---

## 7. Tiêu chuẩn bàn giao lại cho Gemini

Trước khi báo xong, Codex phải tự chạy và xác nhận pass:
```bash
npm run typecheck
npm run build
npm test
```
Trong phản hồi bàn giao, liệt kê chính xác:
1. Danh sách file đã sửa/tạo trong `src/ui/*` và `src/styles/*`.
2. Xác nhận đã kiểm tra trực quan cả 8 trạng thái `?mock=1&state=...` trên Desktop & Mobile (Light + Dark).
3. Danh sách bất kỳ thư viện/font/icon mới nào (nếu có) kèm nguồn + giấy phép để Gemini cập nhật `legal/licences.json` và chạy tiếp kiểm định Playwright 7 khung nhìn + nối Google Maps API ở S3.
