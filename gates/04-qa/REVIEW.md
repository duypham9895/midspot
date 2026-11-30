---
stage: 04-qa
date: 2026-11-30
status: pass
owners: QA + SWE
reviewer: Same vendor, same priors — no external verifier ran (fresh-context Gemini subagent review c44fabb9).
---

# REVIEW — midspot (S4 QA)

> **Nhãn kiểm chéo (`Quy tắc 7`):** Same vendor, same priors — no external verifier ran (phiên `research` độc lập `c44fabb9`, model `pro`, ngữ cảnh sạch không nhìn hội thoại build).

## 1. Lỗi đã xác nhận và đã sửa dứt điểm trong S4

| # | Nguồn phát hiện | Vấn đề | Cách sửa đã áp dụng & kiểm thử hồi quy |
|---|---|---|---|
| **1** | Subagent `c44fabb9` | `worker/index.ts` chia bucket `MY_RATE_LIMITER` theo từng `scope` riêng lẻ; chưa rơi `404` cho `/api/*` lạ trước `ASSETS` fallback | Gom chung key `paid:${ipHash}` cho `/api/search` + `/api/exact-eta`, trả `404` cho `/api/*` / `/v1/*` không khớp, ghi chú rõ giới hạn `period: 60s` của Cloudflare + QPD Console trong `wrangler.jsonc` (`tests/worker.test.mjs`) |
| **2** | Subagent `c44fabb9` | `mergeExactEtaIntoVenues` đánh rơi `N - 5` mốc không đo trong Route Matrix và cho quán đuôi chưa đo vượt lên hạng `#1` | Giữ nguyên đủ `N` mốc trong `eta-breakdown` và ép quán đã đo Route Matrix xếp trước nhóm đuôi chưa đo (`tests/appController.test.mjs`) |
| **3** | Subagent `c44fabb9` | `onCheckExactEta` và `onSelectSuggestion` thiếu race-guard khi đổi thành phố/mốc; lỗi ETA không bật `status: 'error'` | Khoá chữ ký `(searchSeq, city, origins)` trước khi áp kết quả bất đồng bộ và chuyển `status: 'error'` để UI hiện `[data-testid="error-state"]` (`tests/appController.test.mjs`) |
| **4** | Subagent `c44fabb9` | Tìm kiếm lặp lại giữ lại danh sách quán cũ bên dưới banner `error` / `quota_fallback` và bỏ qua `customQuery` rỗng | Xoá `venues` cũ khi bắt đầu `loading`, chặn `customQuery` rỗng và phát `origins_ready` khi tìm với `2` mốc mặc định (`tests/appController.test.mjs`) |
| **5** | Subagent `c44fabb9` | `VietmapMap` / `VietmapMeetingRoutes` có thể kích hoạt trong production (vẽ dữ liệu Google lên non-Google SDK và gọi `/api/preview/vietmap-routes` không tồn tại) | Khoá `useVietmap` và `VietmapMeetingRoutes` strictly trong `Boolean(previewEstimate)` (`src/ui/MidspotShell.tsx`, xác minh bằng `tests/contract.test.mjs` và Playwright live `vietmapLeakCalls=[]`) |
| **6** | Subagent `c44fabb9` | `POST /v1/pulse` gặp JSON `null` gây crash `500` và chưa kiểm giá trị enum chuỗi | Kiểm tra `!rawJson \|\| typeof rawJson !== 'object'` trả `400` và lọc whitelist giá trị enum (`worker/pulse.ts`, `tests/worker.test.mjs`) |
| **7** | Subagent `c44fabb9` | `upstream.json()` thiếu `try/catch` và `handleExactEta` không kiểm phần tử mảng `origins`/`venues` | Bọc `safeReadJson` trả `502`, kiểm tra `id`/`placeId`/`lat`/`lng` từng phần tử trả `400` (`worker/googleProxy.ts`, `tests/worker.test.mjs`) |
| **8** | Playwright S4 | `<StrictMode>` làm `session_started` phát 2 lần trong một phiên | Thêm `sessionStartedRef` trong `src/main.tsx` bảo đảm đúng `1` event/phiên (xác minh lại bằng Playwright live) |

## 2. Điểm lưu ý trước khi lên S5 (Ambiguous / Deferred)

- `wrangler.jsonc` đang đặt `TURNSTILE_HOSTNAMES = "midspot.workers.dev"`: khi deploy S5 lên subdomain thật `midspot.<account>.workers.dev`, ops cần cập nhật biến này trùng khớp hostname production.
- Chế độ VIETMAP preview chỉ còn chạy khi bật cờ preview (`?mock=1` ở local); phiên bản live dùng thuần Google Maps (`Dynamic Maps` hoặc `Maps Embed`).
- Các điểm ngoại vi hình học (`nudgeOutOfRiverChannel` dùng bán kính `0.30 km` so với độ rộng sông Hồng, `computeGeometricMedian` trên `(lat, lng)` tại Hà Nội chênh ~6.7% tỷ lệ kinh độ) ở mức chấp nhận được cho vòng lọc thô `$0` trước khi `Places Search` lấy toạ độ quán thật trên đất liền.

## 3. Không thuộc phạm vi soát (Not reviewed)

- Kết nối live thật tới Cloudflare Worker (`wrangler deploy`), widget Turnstile trên domain production, hạn mức billing/QPD trên Google Cloud Console, và WebView Zalo/Messenger trên thiết bị thật.
