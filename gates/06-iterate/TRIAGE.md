---
stage: 06-iterate
date: 2026-11-30
status: in-progress
owners: PM + QA
---

# TRIAGE — midspot (S6 Iterate)

> **Quy tắc append-only (`docs/stages.md`):** Chỉ thêm dòng mới kèm ngày ở cuối bảng bên dưới. Không sửa hoặc xoá các dòng lịch sử cũ.

## 1. Thang phân loại ưu tiên & hành động tương ứng

| Mức | Dấu hiệu sự cố | Hành động bắt buộc |
|---|---|---|
| **P0** | Gãy luồng tìm quán trên production, vượt trần chi phí Google Cloud hoặc phát sinh vi phạm ToS/PII | Ngắt ngay về `$0` Maps Embed (`QPD = 0`) hoặc chạy `wrangler rollback` theo `gates/05-launch/LAUNCH-READINESS.md` trước khi mở nhánh sửa |
| **P1** | Gãy WebView Zalo/Messenger trên iOS/Android thật, sai liên kết Google Maps hoặc hỏng Turnstile trên domain thật | Mở nhánh `fix/<slug>`, sửa kèm test hồi quy ở `tests/*` và giữ con trỏ pipeline minh bạch |
| **P2** | Lệch chi tiết UI nhỏ hoặc bổ sung thêm mốc quận/giao lộ TP.HCM và Hà Nội | Gom theo lô vào bản cập nhật `v1.1` trên nhánh `feat/*` |
| **P3** | Đề xuất tính năng mới (chia sẻ phòng bình chọn, lọc giờ mở cửa trên key chung) | Đối chiếu mục *Ba thứ KHÔNG làm* trong `gates/ONE-PAGER.md` trước khi duyệt mở lại `01-spec` |

## 2. Nhật ký sự cố thực địa (append-only)

| Ngày | Mức | Nguồn báo | Mô tả sự cố / Đề xuất | Trạng thái & PR sửa |
|---|---|---|---|---|
| 2026-11-30 | — | Khởi tạo S6 | Chưa có sự cố thực địa (ứng dụng vừa khởi tạo S6 sau bước chuẩn bị phát hành cục bộ, chưa deploy live). | Open — theo dõi khi phát hành |
| 2026-12-01 | P1 | Duy (live `midspot.duypham.me`) | Chỉ `cafe` trả kết quả ở TP.HCM; 6 loại còn lại + Hà Nội rỗng, `Tuỳ chọn` chỉ khớp `venue.name` và đổi city/category trước khi bấm tìm bị gọi `calculatePreview` sớm. Đã bổ sung 42 quán thật cho đủ 7 nhóm ở cả `hcmc` & `hanoi` (`src/mocks/previewVenues.ts`), lọc đa từ khoá không dấu/có dấu + chặn `custom` rỗng (`src/mocks/calculatePreview.ts`), đồng bộ hành vi idle trong `createMockActions` (`src/main.tsx`), và khoá bằng test ma trận tất cả category × 2 thành phố (`tests/preview.test.mjs`). Bài học: mọi fixture/preview phải có test bao phủ toàn bộ `PLACE_CATEGORIES` × mọi thành phố và giữ parity state machine với live mode. | Fixed on `fix/all-categories-and-hanoi-preview` |
| 2026-12-01 | P1 | Duy (live `midspot.duypham.me`) | Link rút gọn `maps.app.goo.gl` / `goo.gl/maps` (vd `https://maps.app.goo.gl/6j6YFx3KWeLVGr9f8`) bị từ chối khi dán trực tiếp. Đã thêm `POST /api/resolve-short-url` (`worker/resolveShortUrl.ts`) mở rộng redirect server-side với allowlist chống SSRF ($0 không tốn quota Google Maps API) và đấu nối bất đồng bộ cho cả live & preview mode (`workerClient.ts`, `appController.ts`, `main.tsx`). | Fixed on `feat/resolve-short-maps-url` |
| 2026-12-01 | P0 | Duy (C1 Design Decision) | Duy chốt phương án **C1**: bỏ hoàn toàn danh sách 42 quán mẫu cố định, tính tâm hình học (`computeFairMidpoint`) + thời gian từng mốc (`estimateHeuristicEta`) hoàn toàn động theo các mốc người dùng chọn, vẽ mốc `1..N` + ghim `Tâm hẹn` + vòng tròn `1,5 km` + đường nối `km · phút` trực tiếp trên VIETMAP (`VietmapMap.tsx`), kèm nút mở Google Maps tìm quanh đúng toạ độ tâm (`MidpointSummary.tsx`) và công tắc xem Google Maps Embed ngay trên bản đồ (`MidspotShell.tsx`). | Fixed on `feat/c1-dynamic-midpoint-map` |
| 2026-12-01 | P1 | Playwright live verification | Toggle sang Google Maps Embed làm unmount `VietmapMap`: effect #1 gọi `map.remove()` xoá `map.style`, khiến cleanup của effect #3 gọi `map.getSource(...)` ném `TypeError` và sập React tree. Đã bọc `safeSetSourceData` và `try/catch` khi `marker.remove()` trong `VietmapMap.tsx`. Bài học: mọi cleanup của effect con dùng Mapbox/Vietmap GL bắt buộc chặn lỗi `map.style === undefined` khi effect cha đã gọi `map.remove()`. | Fixed on `fix/vietmap-unmount-cleanup` |
| 2026-12-02 | P1 | Duy (live `midspot.duypham.me`) | Tuyến nối trên bản đồ VIETMAP trước đó vẽ đường chim bay 2 điểm thẳng băng xuyên sông thay vì tuyến đường bộ thực tế cho xe máy/ô tô. Đã thêm `POST /api/road-routes` (`worker/roadRoutes.ts`) dùng OSRM + backup `routing.openstreetmap.de` (miễn phí \$0, hiệu chỉnh tốc độ đô thị `Xe máy` / `Ô tô`), bỏ hoàn toàn vẽ đường thẳng 2 điểm trong `VietmapMap.tsx`, đồng bộ công tắc `Xe máy` / `Ô tô` giữa bản đồ và `MidpointSummary.tsx`. Bài học: không bao giờ vẽ đoạn thẳng 2 điểm thay cho tuyến đường bộ trên bản đồ giao thông thực địa. | Fixed on `fix/real-road-routes-vehicle-toggle` |
