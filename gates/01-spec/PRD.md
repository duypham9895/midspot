---
stage: 01-spec
date: 2026-11-29
status: pass
decision: Option B — Pure Google Maps ($0.00/mo)
owners: PM + Data + Legal + Writer
reviewer: Same vendor, same priors — no external verifier ran.
---

# PRD — midspot (`v1`, Pure Google Maps `$0/tháng`)

> **Tóm tắt quyết định:** Duy chọn **Phương án B — thuần Google Maps nhưng `$0/tháng`** (`Quyết định A`, 2026-11-29). Để chạy được ở mức `$0` mà không vỡ bill hay dính ToS `3.2.3`, `v1` khóa kiến trúc 3 tầng: **Layer 0** (từ điển mốc công cộng + parse link Google Maps + `Maps Embed` không giới hạn + outbound link chỉ đường), **Layer 1** (`Places Pro` khóa cứng `FieldMask` + `ComputeRouteMatrix Essentials` chỉ chạy khi bấm nút + hard `QPD` dưới trần miễn phí), và **Layer 2** (`Cloudflare Workers` + `Turnstile` + fallback tự động về `Maps Embed` + tuỳ chọn `BYOK`).
>
> **Cập nhật 2026-11-30 (`Quyết định 1/2`):** Duy chốt bỏ hẳn tính năng `BYOK` ở cả UI, hợp đồng `src/contracts/midspot.ts` và spec S1. Khi hết hạn mức miễn phí ngày, hệ thống chuyển thẳng sang `Maps Embed ($0)` và không hỗ trợ mở khoá trường Enterprise.

## Problem & Traceability

Mọi yêu cầu dưới đây truy vết trực tiếp từ bằng chứng S0 trong `PRODUCT-BRIEF.md` và `RESEARCH-REPORT.md`:

| Nỗi đau / Ràng buộc S0 đã kiểm chứng | Yêu cầu v1 đáp ứng |
|---|---|
| Google Maps bỏ tính năng Group Planning 2018–2019 và chưa có nút "tìm quán ở giữa N điểm"; người dùng TP.HCM/HN phải đoán quận giáp ranh rồi đo tay (`Workarounds`). | Cho phép nhập `2–10` mốc công cộng và tính vùng trung tâm công bằng trong `< 10` giây (`US-01`..`US-03`). |
| Điểm trung tâm hình học thuần thường rơi xuống sông Sài Gòn hoặc kẹt cầu giờ cao điểm (`Algorithms` + `HCMC Bridges`). | Dùng Geometric Median (Weiszfeld) + phạt vượt sông/cầu cho phép lọc thô `$0`, kèm nút đo ETA đường bộ thực tế (`US-03`, `US-04`). |
| Link phòng nhóm mở trong WebView Zalo/Messenger gãy khi đòi GPS và chạm Luật `91/2025` + NĐ `356/2025` (`WebView UX` + `LEGAL-SCREEN.md`). | Luồng 1 người chủ xị nhập mốc công cộng (quận/giao lộ/landmark), **cấm `navigator.geolocation`** (`US-01`). |
| Google Maps từ 03/2025 tách free tier theo SKU (`10k` Essentials / `5k` Pro / `1k` Enterprise) và `FieldMask` Enterprise (`rating`, `openingHours`) đẩy giá lên `$35–$40+/1k`; GCP Budget không tự ngắt (`ECONOMICS`). | Khóa `FieldMask` ở bậc Pro (`businessStatus` + `googleMapsUri`, **bỏ `rating`/`openingHours` trên key chung**), ép `QPD` cap + fallback sang `Maps Embed` miễn phí (`US-07`). |
| Codex phụ trách UI/UX web ở S2/S3 theo `docs/CODEX-UI-HANDOFF.md`. | Tách rạch ròi giao diện qua `src/contracts/midspot.ts`, `?mock=1`, và bộ `data-testid` cố định. |

## User Stories

- **US-01 (Nhập N mốc không cần GPS):** Là người chủ xị, tôi muốn thêm `2–10` mốc xuất phát tại TP.HCM / Hà Nội bằng cách bấm nhanh các mốc quận/giao lộ có sẵn (`Layer 0`, `0` API), dán link Google Maps (`0` API), hoặc gõ tìm qua Autocomplete (có session token) mà không phải đăng nhập hay cấp quyền GPS.
- **US-02 (Chọn loại địa điểm hoặc từ khoá tự do):** Là người chủ xị, tôi muốn chọn nhanh loại quán (`Cafe`, `Nhà hàng / Quán ăn`, `Trà sữa / Đồ ngọt`, `Bar / Pub`, `Coworking`, `Công viên`, `Rạp phim`) hoặc nhập từ khoá tuỳ chỉnh (ví dụ `"cafe yên tĩnh"`, `"bún đậu"`) để tìm đúng gu nhóm.
- **US-03 (Tìm điểm công bằng tức thì — `$0` Routing):** Là người chủ xị, khi bấm **"Tìm quán ở giữa"**, tôi muốn hệ thống tính vùng trung tâm bằng `Geometric Median` có xét phạt qua sông/cầu, rồi gọi đúng `1` lệnh `Places Search (Pro)` quanh vùng đó để trả về tối đa `6` quán kèm khoảng cách/ước lượng cân bằng trên nền Google Maps (`Dynamic Maps` hoặc `Maps Embed`).
- **US-04 (Đo ETA đường bộ chính xác theo yêu cầu):** Là người chủ xị, khi muốn chắc chắn hơn về kẹt cầu hoặc đường vòng, tôi có thể bấm nút **"Đo ETA chính xác"** để gọi `ComputeRouteMatrix (Essentials)` (`travelMode=DRIVE`, `TRAFFIC_UNAWARE`, tối đa `5` mốc đại diện × `4` quán = `20` elements/lần bấm) và sắp xếp lại quán theo `Minimax` (giảm thời gian người đi xa nhất) + `Sum ETA`.
- **US-05 (Xác minh trực tiếp & mở chỉ đường 1 chạm):** Là thành viên nhóm, tôi muốn bấm **"Xem trên Google Maps"** (`googleMapsUri`) để kiểm tra giờ mở cửa/đánh giá/ảnh thật trước khi chốt, hoặc bấm **"Chỉ đường"** (`https://www.google.com/maps/dir/?api=1&destination=...&destination_place_id=...`) để mở điều hướng ngay.
- **US-06 (Copy thẻ tóm tắt gửi Zalo/Messenger):** Là người chủ xị, tôi muốn bấm **"Copy thẻ gửi nhóm"** để chép danh sách top `3–6` quán kèm khoảng cách/ETA từng mốc và link Google Maps (có ô text chọn tay dự phòng nếu WebView chặn `navigator.clipboard`).
- **US-07 (Sống sót ở `$0/tháng` khi chạm trần ngày hoặc dùng BYOK):** Là người dùng gặp lúc hết hạn mức ngày, tôi vẫn dùng được ngay bản đồ `Maps Embed` miễn phí không giới hạn kèm link mở Google Maps tìm quanh điểm giữa, hoặc dán tạm Google Maps API Key cá nhân (`sessionStorage`, không gửi lên server lưu trữ) để mở khoá đủ tính năng.

## Kiến trúc Pure Google Maps `$0/tháng` & Hàng rào SKU

| Tầng | Thành phần / SKU Google Maps | Hạn mức Free (03/2025) | Trần cứng `QPD` & Cơ chế bảo vệ | Hành vi khi hết hạn mức ngày |
|---|---|---|---|---|
| **Layer 0** | Từ điển ~80 mốc TP.HCM/HN + parser URL + `Maps Embed API` (`iframe`) + Outbound Directions URLs | **Không giới hạn (`$0`)** | Không cần `QPD` cap; chạy trực tiếp trên trình duyệt | Luôn hoạt động `100%` |
| **Layer 1a** | `Maps JavaScript API` (Dynamic Maps) | `10.000` loads/tháng | Khóa HTTP Referer + `QPD <= 300/ngày` | Tự chuyển khung bản đồ sang `Maps Embed API` (`$0`) |
| **Layer 1b** | `Places API (New) Autocomplete` | `10.000` req/tháng | Bắt buộc khớp `sessionToken` + debounce `400ms` + tối thiểu `3` ký tự + `QPD <= 300/ngày` | Giữ nguyên chọn nhanh từ điển mốc TP.HCM/HN + dán link Google Maps |
| **Layer 1c** | `Places API (New)` Nearby / Text Search (**Pro ONLY**) | `5.000` req/tháng | **Khóa `X-Goog-FieldMask`:** `places.id,places.displayName,places.formattedAddress,places.location,places.primaryType,places.businessStatus,places.googleMapsUri` + `QPD <= 150/ngày` | Chuyển sang `Maps Embed` mode `search` quanh toạ độ trung tâm + nút mở thẳng Google Maps Search |
| **Layer 1d** | `Routes API` `computeRouteMatrix` (**Essentials ONLY**) | `10.000` elements/tháng | Chỉ chạy khi bấm nút **"Đo ETA chính xác"**; `travelMode=DRIVE`, `TRAFFIC_UNAWARE`; giảm còn `<= 5` mốc đại diện × `<= 4` quán (`<= 20` elements/click); `QPD <= 300` elements/ngày | Ẩn ETA phút, giữ xếp hạng khoảng cách đường bộ ước lượng + nút xem thời gian thực trên Google Maps |
| **Layer 2** | Edge Proxy (`Cloudflare Workers Free`) + `Turnstile` + `BYOK` | `$0/tháng` (`100k` req/ngày) | `env.MY_RATE_LIMITER` (`<= 10` lượt search/IP/ngày) + xác thực Turnstile trước khi gắn server key; `BYOK` chạy trực tiếp từ browser (`sessionStorage`) | Hiển thị banner nhẹ kèm nút dùng `Maps Embed` miễn phí hoặc nhập `BYOK` |

**Xử lý xung đột `N=2..10` mốc vs trần `N<=5` của Route Matrix:**
- Người dùng nhập tối đa `10` mốc cho phép tính `Layer 0` (`Geometric Median` + phạt cầu sông chạy tại `$0` cho cả `10` mốc).
- Khi bấm **"Đo ETA chính xác"** nếu `N > 5`, hệ thống tự động chọn **5 mốc biên đại diện** (ưu tiên 2 mốc xa trọng tâm nhất, mốc đại diện hai bên sông Sài Gòn/sông Hồng nếu có, và các góc phân tán lớn nhất) để gửi `computeRouteMatrix` (`<= 5 × 4 = 20` elements), đồng thời hiển thị rõ nhãn `"Đo đại diện 5/N mốc biên"`.

## Place Categories & UI Copy (Writer)

- **Preset loại địa điểm (khớp `Table A` của Places API New):**
  - `cafe` -> `"Cà phê"` (`includedTypes: ["cafe", "coffee_shop"]`)
  - `restaurant` -> `"Ăn uống"` (`includedTypes: ["restaurant"]`)
  - `tea_dessert` -> `"Trà sữa · Ngọt"` (`includedTypes: ["tea_house", "dessert_shop"]`)
  - `bar` -> `"Bar · Pub"` (`includedTypes: ["bar"]`)
  - `coworking` -> `"Làm việc · Học"` (`includedTypes: ["coworking_space", "library"]`)
  - `park` -> `"Công viên"` (`includedTypes: ["park"]`)
  - `entertainment` -> `"Phim · Hát"` (`includedTypes: ["movie_theater", "karaoke"]`)
  - `custom` -> `"Tuỳ chọn"` (`Text Search` với `textQuery`)
- **Ràng buộc copy & chống hiểu nhầm (T3 catch):** Vì **key dùng chung không gọi `rating` hay `openingHours` (Enterprise)**, giao diện mặc định **TUYỆT ĐỐI KHÔNG** vẽ huy hiệu số sao (`4.5★`) hay nhãn `"Đang mở cửa"`. Chỉ hiển thị tên quán, địa chỉ ngắn, `businessStatus` (cảnh báo nếu `CLOSED_TEMPORARILY`), khoảng cách/ETA công bằng, và nút **"Xem đánh giá & giờ mở trên Google Maps"**. (Các trường Enterprise chỉ mở khi người dùng tự bật chế độ `BYOK`.)
- **8 trạng thái UI bắt buộc cho Codex:** `idle`, `typing`, `loading`, `empty`, `success`, `error`, `quota_fallback`, `mobile_sheet`. Dòng hướng dẫn nhập liệu mặc định: *"Chọn quận, giao lộ hoặc mốc gần bạn — không cần nhập địa chỉ nhà riêng."*

## Non-Goals

- Không tạo tài khoản, không lưu danh bạ bạn bè, không lưu lịch sử tìm kiếm vào database.
- Không gọi `navigator.geolocation` hay xin quyền vị trí trình duyệt.
- Không tạo phòng chat / bình chọn realtime nhiều người tự bấm link trong app.
- Không vẽ dữ liệu Google Places/Routes lên `MapLibre`, `OSM`, hay bản đồ không phải Google; không lưu tên quán/đánh giá/giờ mở cửa/ETA Google vào `Cloudflare KV` hoặc database (`ToS 3.2.3`).
- Không mở bất kỳ field Enterprise nào (`rating`, `userRatingCount`, `currentOpeningHours`, `priceLevel`, `parkingOptions`, `photos`, `TWO_WHEELER`) trên API key mặc định của xưởng.

## T2 Cross-Dept Review (Design & SWE)

- **Câu hỏi từ Phòng Design:** *"Nếu giao diện mặc định không có ảnh quán, số sao hay giờ mở cửa để giữ mức `$0` Pro SKU, thẻ quán có bị trơ và thiếu tin cậy không?"*
  **Trả lời trong spec:** Không biến thẻ thành bảng dữ liệu khô; tập trung đúng thế mạnh lõi là **chỉ số công bằng hành trình** (khoảng cách/ETA từng mốc xuất phát, đánh dấu người đi xa nhất, gợi ý tránh kẹt cầu) kèm `businessStatus` và nút 1 chạm mở thẳng trang Google Maps chính chủ của quán (`googleMapsUri`) để xem ảnh/review thật.
- **Câu hỏi từ Phòng SWE:** *"Cloudflare Workers Free không có bộ đếm nguyên tử toàn cục nếu không dùng Durable Objects — làm sao chắc chắn không vượt `QPD` trên Google Cloud?"*
  **Trả lời trong spec:** `env.MY_RATE_LIMITER` của Workers chặn lạm dụng theo từng pop/IP (`10` lượt/ngày), còn **hàng rào chặn cứng thực sự nằm ở `Requests per day` (QPD) đặt trực tiếp trong Google Cloud Console** (`300` Dynamic Maps, `300` Autocomplete, `150` Search Pro, `300` Route Matrix elements). Khi Google trả `429` / `OVER_QUERY_LIMIT`, Worker trả mã `QUOTA_FALLBACK` để UI chuyển liền sang `Maps Embed` (`$0` không giới hạn).

## T3 Independent Replication Check

- **Đối chiếu giữa bản nháp S1 và phiên T3 độc lập (chạy trước khi viết `PRD.md`):**
  - **Đồng thuận:** Cùng chốt 7 luồng chức năng cốt lõi, bắt buộc khóa `X-Goog-FieldMask` tránh leo bậc Enterprise, bắt buộc tách `ComputeRouteMatrix` thành nút bấm riêng, và cấm cache Places hay dùng `navigator.geolocation`.
  - **Điểm T3 phát hiện giúp sửa thẳng spec:**
    1. T3 xác minh `places.googleMapsUri` và `places.businessStatus` thuộc **Pro tier** (hợp lệ cho `$0` FieldMask), trong khi `rating` và `openingHours` thuộc **Enterprise** — buộc loại bỏ badge số sao/giờ mở cửa khỏi UI mặc định.
    2. T3 chỉ ra xung đột giữa `2–10` mốc trong `ONE-PAGER.md` với giới hạn `N <= 5` của `ComputeRouteMatrix` -> đã bổ sung quy tắc rút gọn 5 mốc biên đại diện.
    3. T3 chỉ ra hạn chế của `Maps Embed` fallback (chỉ hiển thị 1 query/1 tuyến, không vẽ đồng thời nhiều pin) và rủi ro `navigator.clipboard` trong WebView Zalo -> đã bổ sung cơ chế fallback hiển thị danh sách text chọn tay.
  - **Nhãn trung thực (`Quy tắc 7`):** *Same vendor, same priors — no external verifier ran.*

## Chưa xác minh được

- Chưa kiểm chứng trực tiếp trên HTML gốc `developers.google.com/maps/documentation/places/web-service/data-fields` xem khi gộp chung `places.googleMapsUri` với `places.id`, `places.location`, `places.formattedAddress` trong cùng một request có giữ đúng bậc **Pro** mà không phát sinh phụ phí ẩn nào khác hay không (sẽ kiểm tra bằng request test trên 1 key hạn mức thấp trước S5).
- Chưa đo thực tế độ chính xác của `computeRouteMatrix` với `travelMode=DRIVE` (`TRAFFIC_UNAWARE`, Essentials) so với thời gian chạy xe máy giờ cao điểm qua cầu Sài Gòn / Thủ Thiêm / Bình Triệu.
- Chưa test thực địa `Maps Embed API` (`search` mode) và `navigator.clipboard` bên trong WebView Zalo / Messenger trên thiết bị iOS và Android thật tại TP.HCM (sẽ kiểm ở S4).
