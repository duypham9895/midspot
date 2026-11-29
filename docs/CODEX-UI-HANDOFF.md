# Hợp đồng bàn giao UI/UX: Codex ↔ Gemini (`midspot`)

> Tài liệu này khoá ranh giới giữa **Codex** (thiết kế & dựng giao diện web) và **Gemini** (đặc tả S1, hợp đồng TypeScript, logic lõi, adapter bản đồ, kiểm định tự động và PR) để khi Codex trả code giao diện, Gemini tiếp quản và ghép chạy thật ngay mà không phải viết lại UI.

---

## 1. Phân tách quyền sở hữu (Ownership Boundary)

| Phần việc | Chủ sở hữu | Phạm vi cụ thể | Giới hạn cứng (KHÔNG làm) |
|---|---|---|---|
| **UI/UX & Presentation** | **Codex** | Design tokens, CSS responsive + Light/Dark, layout, components (`src/ui/*`), interactive mockup (`docs/mockup-*.html`), đủ 8 trạng thái UI (`idle`, `typing`, `loading`, `empty`, `success`, `error`, `quota-capped fallback`, `mobile sheet`). | **Không** gọi trực tiếp `fetch()` tới Google Maps / OSRM / Valhalla; **không** chứa API key hay thuật toán tính ETA trong component UI. |
| **Spec, Contracts, Core & QA** | **Gemini** | Chốt S1 Spec + xuất hợp đồng `src/contracts/midspot.ts`; soạn prompt chi tiết cho Codex khi vào S2 (lưu tại `gates/02-design/CODEX-UI-PROMPT`); viết `src/core/*` (thuật toán Minimax/Sum ETA, outbound link `google.com/maps/dir/?api=1&...`, copy thẻ Zalo) và `src/adapters/*`; chạy `anti-ai-ui` (`H1–H7`), `vibe-responsive-ui` (`LUẬT 13 · R1–R5 & U1–U7`), `LUẬT 13b` (Zero-Overlap Playwright 7 khung nhìn), sổ giấy phép asset và `scripts/vibe-check.sh`. | **Không** sửa lại thẩm mỹ cốt lõi của Codex nếu không vướng lỗi responsive, accessibility hoặc ToS/pháp lý. |

---

## 2. Hợp đồng kỹ thuật để Gemini tiếp quản không gãy

1. **Hợp đồng TypeScript (`src/contracts/midspot.ts` — sinh ở cuối S1 / đầu S2 trước khi gọi Codex):**
   - Khai báo đầy đủ kiểu dữ liệu: `OriginPoint`, `PlaceCategory`, `VenueCandidate`, `EtaBreakdown`, `MidspotViewState`, và `MidspotActions` (`onAddOrigin`, `onRemoveOrigin`, `onSelectCategory`, `onSearch`, `onCopyZaloSummary`, `onOpenGoogleMaps`).
   - Mọi component UI của Codex chỉ nhận `state: MidspotViewState` và `actions: MidspotActions` qua props/store contract.
   - Bắt buộc hỗ trợ cờ `?mock=1` đọc từ fixture tĩnh để Codex tự chạy preview độc lập và Gemini kiểm thử UI tách rời khỏi backend.
2. **Bộ `data-testid` cố định phục vụ Playwright QA:**
   - `origin-input`, `origin-chip`, `category-pill-<slug>`, `find-midpoint-btn`, `map-canvas`, `venue-card`, `eta-breakdown`, `copy-zalo-btn`, `open-gmaps-btn`, `empty-state`, `error-state`, `quota-fallback-banner`.
3. **Ràng buộc UI/UX & Pháp lý bắt buộc Codex tuân thủ (`LUẬT 13 · 13b · 15` + `LEGAL-SCREEN.md`):**
   - Mobile-first phủ 7 khung nhìn (`320`, `362`, `390`, `768`, `820`, `1024`, `1440px`), `0px` tràn ngang, Light + Dark OKLCH kèm fallback màu rắn.
   - Touch target `>= 44px`, input font-size `>= 16px`, `tabular-nums` cho phút ETA, leading thoáng cho dấu chồng tiếng Việt, đặt `@media (hover: hover)` **sau** mọi media query bố cục.
   - `0` dev chrome lộ ra ngoài, `0` nút emoji thô, `0` chồng lấn sibling `> 0.5px` ở cả trạng thái idle và hover, tôn trọng `prefers-reduced-motion`, mỗi file code `<= 800` dòng.
   - Không thêm nút xin `navigator.geolocation` (GPS cá nhân); giữ nguyên attribution bản đồ theo giấy phép nguồn dữ liệu và liệt kê rõ nguồn + giấy phép mọi font/icon/thư viện UI bên thứ ba mới thêm.

---

## 3. Quy trình bàn giao khi tới S2 Design & sau khi Codex trả kết quả

### A. Đầu S2 (sau khi Duy chốt S0 & S1)
Gemini tự động soạn file prompt hoàn chỉnh cho Codex tại `gates/02-design/CODEX-UI-PROMPT` gồm:
- Ngữ cảnh từ `ONE-PAGER.md`, các ràng buộc màn hình từ S1 Spec và `LEGAL-SCREEN.md` (không GPS, attribution đúng stack).
- Bản đầy đủ `src/contracts/midspot.ts`, bảng `data-testid` cố định, bộ 8 trạng thái UI, và các ngưỡng kiểm tra `LUẬT 13 · 13b · 15`.

### B. Checklist 5 bước Gemini chạy ngay khi nhận kết quả từ Codex
1. **Kiểm tra type & ranh giới import:** Xác nhận `src/ui/*` chỉ import kiểu từ `src/contracts/midspot.ts`, không rò `fetch()` hay API key.
2. **Nối logic & adapter thật:** Gắn `src/core/*` (tính toán điểm công bằng, tạo thẻ Zalo, link chỉ đường Google Maps) và `src/adapters/*`, đối chiếu cả chế độ `?mock=1` lẫn dữ liệu thật.
3. **Chạy kiểm định giao diện tự động:** Quét `anti-ai-ui`, chạy Playwright 7 khung nhìn Light/Dark kiểm tràn ngang, tương phản và `LUẬT 13b` zero-overlap (`<= 0.5px`).
4. **Cập nhật sổ giấy phép:** Ghi nhận đầy đủ font, icon SVG, hoặc package UI mới do Codex đưa vào trước khi qua S3/S4.
5. **Chạy kiểm tra xưởng & mở PR:** Chạy `scripts/vibe-check.sh` kèm unit/e2e test, commit trên nhánh phụ và mở PR vào `main` theo `LUẬT 12`.
