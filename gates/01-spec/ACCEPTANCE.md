---
stage: 01-spec
date: 2026-11-29
status: pass
owners: PM + QA + SWE
---

# ACCEPTANCE — midspot (S1 Spec)

Mọi tiêu chí dưới đây là hợp đồng kiểm thử cho S3 Build và S4 QA. Thiếu bất kỳ mục `AC-*` nào dưới đây ⇒ không đạt S4.

| ID | Nhóm | Điều kiện & Kết quả mong đợi (Given / When / Then) |
|---|---|---|
| **AC-01** | Nhập mốc | **Given** người dùng mở app ở trạng thái `idle`, **When** chọn nhanh từ danh sách mốc TP.HCM/HN hoặc dán URL Google Maps có toạ độ, **Then** thêm được mốc vào danh sách `2..10` mốc mà **không** phát sinh bất kỳ request mạng trả phí nào tới Google Places/Geocoding. |
| **AC-02** | Autocomplete | **Given** người dùng gõ vào ô tìm mốc, **When** chuỗi `< 3` ký tự hoặc chưa quá `400ms` debounce, **Then** chỉ lọc từ điển nội bộ; khi gọi Places Autocomplete (New), bắt buộc gửi kèm `sessionToken` UUID hợp lệ và reset `sessionToken` sau khi chọn xong. |
| **AC-03** | Loại địa điểm | **Given** người dùng chọn preset (`Cà phê`, `Ăn uống`, `Trà sữa · Ngọt`, `Bar · Pub`, `Làm việc · Học`, `Công viên`, `Phim · Hát`) hoặc nhập từ khoá tuỳ chọn, **When** bấm tìm kiếm, **Then** payload gọi Worker map đúng `includedTypes` Table A (hoặc `textQuery` khi là `custom`). |
| **AC-04** | Chống rơi giữa sông | **Given** `2..10` mốc nằm hai bên sông Sài Gòn (ví dụ Q7 và Thảo Điền/Bình Thạnh), **When** chạy thuật toán `Layer 0`, **Then** hệ thống tính `Geometric Median` kèm trọng số phạt qua sông/cầu và trả về các quán hợp lệ trên đất liền từ Google Places, không hiển thị điểm hẹn nằm giữa lòng sông. |
| **AC-05** | Khóa FieldMask Pro | **Given** code Worker hoặc client chuẩn bị gửi request tới `Places API (New)`, **When** kiểm tra header `X-Goog-FieldMask` ở unit test và runtime guard, **Then** header CHỈ chứa tập cho phép (`places.id`, `places.displayName`, `places.formattedAddress`, `places.location`, `places.primaryType`, `places.businessStatus`, `places.googleMapsUri`) trên key mặc định; chứa `*` hoặc bất kỳ field Enterprise nào (`rating`, `userRatingCount`, `currentOpeningHours`, `priceLevel`, `parkingOptions`, `photos`) ⇒ **throw/reject ngay lập tức**. |
| **AC-06** | Ràng buộc Route Matrix | **Given** danh sách kết quả đã hiển thị `K` quán (`K <= 6`) cho `N` mốc (`2..10`), **When** người dùng chưa bấm nút **"Đo ETA chính xác"**, **Then** `0` request gửi tới `computeRouteMatrix`; **When** người dùng bấm nút đó, **Then** hệ thống kẹp `N_matrix <= 5` (chọn 5 mốc biên nếu `N > 5`), `K_matrix <= 4` (tổng `<= 20` elements), `travelMode = DRIVE`, `routingPreference = TRAFFIC_UNAWARE`. |
| **AC-07** | Edge Guard | **Given** request tìm quán gửi tới Cloudflare Worker proxy, **When** thiếu hoặc sai `Turnstile` token hoặc vượt quá `10` lượt/IP/ngày, **Then** Worker từ chối trước khi chạm Google API và trả mã lỗi sạch cho UI. |
| **AC-08** | Fallback `$0` Embed | **Given** Worker nhận lỗi `429` / `RESOURCE_EXHAUSTED` hoặc hết hạn mức `QPD` ngày, **When** trả về trạng thái `quota_fallback`, **Then** UI tự động nạp `Maps Embed API` (`iframe` miễn phí vô hạn) quanh toạ độ trung tâm và hiện nút mở Google Maps tìm quanh điểm giữa mà **không** treo màn hình. |
| **AC-09** | BYOK an toàn | **Given** người dùng mở tuỳ chọn nhập API key cá nhân (`BYOK`), **When** nhập key và tìm kiếm, **Then** key chỉ lưu trong `sessionStorage` của trình duyệt, không gửi về server để lưu trữ, và biến mất khi đóng tab (hoặc khi bấm nút xoá key). |
| **AC-10** | Outbound Google Maps | **Given** mỗi thẻ quán trong danh sách kết quả, **When** người dùng bấm **"Chỉ đường"** hoặc **"Xem giờ & đánh giá"**, **Then** mở link `https://www.google.com/maps/dir/?api=1&destination=...&destination_place_id=...` (luôn có cả `destination` lẫn `destination_place_id` khi có `place_id`) hoặc `googleMapsUri` chính chủ. |
| **AC-11** | Copy thẻ Zalo | **Given** đã có ít nhất `1` quán kết quả, **When** bấm **"Copy thẻ gửi nhóm"**, **Then** sao chép bản tóm tắt tiếng Việt sạch (tên quán, địa chỉ, khoảng cách/ETA công bằng, link Google Maps) qua `navigator.clipboard`; nếu trình duyệt/WebView chặn clipboard thì mở hộp text chọn sẵn để copy tay. |
| **AC-12** | UI trung thực | **Given** chạy ở chế độ key mặc định (`shared`), **When** kiểm tra DOM của thẻ quán, **Then** không hiển thị dữ liệu bịa hoặc số sao/giờ mở cửa giả (`0` star badge, `0` nhãn `"Đang mở cửa"` khi chưa có dữ liệu Enterprise). |
| **AC-13** | Pháp lý ToS & PII | **Given** toàn bộ mã nguồn `midspot`, **When** grep/test tĩnh ở S4, **Then** `0` lần gọi `navigator.geolocation`, `0` thư viện `maplibre`/`leaflet`/`osm` dùng chung với dữ liệu Google, và `0` logic ghi tên/giờ/rating/ETA Google vào `KV` hay database. |
| **AC-14** | Hợp đồng Codex | **Given** UI do Codex dựng trong `src/ui/*`, **When** chạy kiểm tra tích hợp với `src/contracts/midspot.ts` và URL `?mock=1`, **Then** toàn bộ 8 trạng thái UI và đủ `14` `data-testid` chuẩn render hoạt động đúng mà không gọi mạng thật. |
| **AC-15** | Responsive & A11y | **Given** kiểm tra Playwright ở 7 khung nhìn (`320·362·390·768·820·1024·1440px`), `Light` + `Dark`, **Then** `0px` tràn ngang, mọi touch target `>= 44px`, input `>= 16px`, `0` chồng lấn sibling `<= 0.5px` (`LUẬT 13b`), và tương phản đạt WCAG AA. |
| **AC-16** | Tracking ẩn danh | **Given** người dùng thao tác hết một luồng tìm quán và copy thẻ, **When** chuyển tab ẩn (`visibilitychange -> hidden`), **Then** gửi tối đa 1 batch tới path trung tính `/v1/pulse` bằng `keepalive: true` chỉ chứa tên event và thuộc tính đếm vô danh (không toạ độ nhà riêng, không địa chỉ thô, không cookie). |

> **Cập nhật 2026-11-30 (`Quyết định 1/2`):** Đã bỏ hẳn tính năng `BYOK` (`AC-09` ngừng áp dụng); `AC-14` cập nhật còn `7` trạng thái UI (`idle`, `typing`, `loading`, `empty`, `success`, `error`, `quota_fallback`) và `13` `data-testid` chuẩn.
