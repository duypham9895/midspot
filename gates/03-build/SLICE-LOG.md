---
stage: 03-build
date: 2026-11-30
branch: feat/s3-build
status: in-progress
owners: SWE + PM
---

# SLICE-LOG — midspot (S3 Build)

## Slice 1 — Core Domain Logic (`src/core/*`) — PASS (2026-11-30)

- **Phạm vi:** Dựng toàn bộ logic thuần trong `src/core/*`, đấu nối vào `src/mocks/calculatePreview.ts` và `src/main.tsx`, viết unit test trong `tests/core.test.mjs`.
- **File đã tạo / cập nhật:**
  - `src/core/googleMapsLinks.ts` (di chuyển từ `src/ui/googleMapsLinks.ts`, giữ re-export mỏng tại `src/ui/googleMapsLinks.ts`)
  - `src/core/geometry.ts` (`haversineKm`, polyline sông Sài Gòn / sông Hồng, `segmentsIntersect`, `crossesMajorRiver`, `distanceToRiverKm`, `computeGeometricMedian` kèm coincidence guard, `nudgeOutOfRiverChannel`, `inferZoneLabel`, `buildEmbedSearchUrl`, `computeFairMidpoint`)
  - `src/core/fairness.ts` (`estimateHeuristicEta` hệ số đường `1.28`, `22 km/h`, phạt qua sông `+7` phút; `attachVenueFairness`; `rankVenuesByFairness` theo `Minimax -> chênh lệch -> tổng ETA`; `selectBoundaryOrigins` kẹp tối đa `5` mốc biên giữ 2 bờ sông + đường kính xa nhất)
  - `src/core/urlParser.ts` (`parseGoogleMapsOriginUrl` ưu tiên ghim `!3d/!4d` trước `@viewport`, hỗ trợ `?q=`, `?query=`, `?ll=`, `?destination=`, toạ độ thô, đọc tên từ `/maps/place/...`, trả lỗi `INVALID_URL` cho link rút gọn `maps.app.goo.gl`)
  - `src/core/zaloSummary.ts` (`formatZaloSummary` tạo tin nhắn tiếng Việt sạch cho tối đa 3 quán đầu)
  - `src/core/fieldMaskGuard.ts` (`assertProFieldMask` khoá cứng 7 field Pro, chặn `*` & field Enterprise; `clampRouteMatrixBudget` kẹp `<= 5` mốc x `<= 4` quán `<= 20` phần tử với `DRIVE` / `TRAFFIC_UNAWARE`)
  - `src/mocks/calculatePreview.ts`, `src/mocks/midspotFixtures.ts`, `src/main.tsx` (dùng `src/core/*`, giữ nguyên `?mock=1`)
  - `tests/core.test.mjs`
- **AC đã phủ & kiểm thử (`14/14` pass):** `AC-01`, `AC-04`, `AC-05`, `AC-06`, `AC-10`, `AC-11`, `AC-13` (và bảo toàn `tests/contract.test.mjs`).
- **Giấy phép & phụ thuộc:** `0` thư viện ngoài mới (`legal/licences.json` giữ nguyên).

## Slice tiếp theo (kế hoạch)

- **Slice 2:** `src/adapters/*` + Cloudflare Worker proxy (Turnstile, rate limit QPD/IP, thực thi `PRO_ALLOWED_PLACE_FIELDS` phía server, fallback Maps Embed `$0`, và `POST /v1/pulse` ẩn danh).
- **Slice 3:** Đấu nối `src/main.tsx` từ mock sang adapter thật, cập nhật `legal/licences.json` (nếu có package mới), chạy QA/TDD toàn diện.
