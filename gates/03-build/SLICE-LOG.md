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

## Slice 2 — Edge Proxy (`worker/*`) & Client Adapters (`src/adapters/*`) — PASS (2026-11-30)

- **Phạm vi:** Dựng `wrangler.jsonc`, Cloudflare Worker proxy (`worker/*`) bảo vệ key Google phía server, client adapters (`src/adapters/*`), cập nhật `tsconfig.json` / `.env.example`, và viết unit test (`tests/worker.test.mjs`, `tests/adapters.test.mjs`).
- **File đã tạo / cập nhật:**
  - `wrangler.jsonc` (khai báo Workers Logs + Traces, `MY_RATE_LIMITER`, Analytics Engine `PULSE_AE`, SPA assets `./dist`, `TURNSTILE_HOSTNAMES`)
  - `worker/types.ts` (khai báo structural bindings và DI cho test, ghi chú `wrangler types`)
  - `worker/turnstile.ts` (`verifyTurnstileToken` fail-closed cho action & hostname allowlist)
  - `worker/googleProxy.ts` (`handleAutocomplete`, `handlePlacePoint`, `handlePlacesSearch` khoá Pro `FieldMask`, `handleExactEta` kẹp `<= 5 x 4 = 20`, fallback `429 QUOTA_EXCEEDED` / `Maps Embed`, `Cache-Control: no-store`)
  - `worker/pulse.ts` (`handlePulseRequest` trên `POST /v1/pulse`, lọc PII theo allowlist từng event, ghi `PULSE_AE`)
  - `worker/index.ts` (`handleWorkerRequest`, hash IP theo ngày UTC, rate limit, chặn path `/collect` / `/track` / `/event` -> `404`, structured JSON logging)
  - `src/adapters/workerClient.ts`, `src/adapters/autocompleteAdapter.ts` (debounce `400ms`, `< 3` ký tự chỉ lọc nội bộ, giữ & xoay `sessionToken` UUID), `src/adapters/pulseTracker.ts` (gom trong bộ nhớ, gửi `keepalive` khi `visibilitychange -> hidden`)
  - `tsconfig.json` (gồm `["src", "worker"]`), `.env.example` (thêm placeholder public `VITE_GOOGLE_MAPS_API_KEY`, `VITE_TURNSTILE_SITE_KEY`)
  - `tests/worker.test.mjs`, `tests/adapters.test.mjs`
- **AC đã phủ & kiểm thử (`23/23` pass):** `AC-02`, `AC-03`, `AC-05`, `AC-06`, `AC-07`, `AC-08`, `AC-10`, `AC-13`, `AC-16`.
- **Giấy phép & phụ thuộc:** `0` thư viện ngoài mới (`legal/licences.json` giữ nguyên).

## Slice tiếp theo (kế hoạch)

- **Slice 3:** Đấu nối `src/main.tsx` từ mock sang adapter thật (giữ nguyên `?mock=1`), hoàn thiện giao diện Turnstile/autocomplete/pulse runtime và chạy kiểm tra QA/TDD toàn diện.
