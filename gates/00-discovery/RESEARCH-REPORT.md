---
stage: 00-discovery
date: 2026-11-29
status: pass
verdict: PIVOT
reviewer: Same vendor, same priors — no external verifier ran.
---

# Báo cáo Deep Research — Midspot (S0 Discovery)

> **Phán quyết: `PIVOT` (KHÔNG làm wrapper gọi live Google Maps APIs cho công chúng; chỉ đi tiếp nếu thu gọn thành công cụ 1-người-nhập-mốc-công-cộng trên Open Stack chi phí cố định hoặc Google Maps có kiểm soát cứng + mở chỉ đường 1 chạm, và định vị rõ là tiện ích theo dịp / portfolio).**

## 1. Tóm tắt điều hành & Câu hỏi bắt buộc

*"Tại sao chưa có sản phẩm nào chiếm lĩnh hẳn bài toán tìm điểm giữa N địa điểm — và một solo dev ở TP.HCM có vượt được rào cản đó không?"*

Chưa ai thống trị mảng này vì bài toán bị kẹp giữa ba gọng kìm thật: **(1) trần nhu cầu thấp và tần suất rời rạc** (ứng dụng đứng đầu App Store là Whatshalfway chỉ có `685` đánh giá sau hơn 4 năm [App Store](https://apps.apple.com/app/whatshalfway/id1571420786)), **(2) bẫy kinh tế đơn vị của Google Maps Platform** sau ngày 01/03/2025 (hạn mức miễn phí tách theo SKU chỉ còn `1.000` lượt Enterprise / `5.000` Pro mỗi tháng, và chỉ cần hỏi thêm giờ mở cửa hay giá quán là toàn bộ request nhảy giá lên `$35–$40+/1.000`), và **(3) hàng rào ToS Section 3.2.3 + Luật Bảo vệ dữ liệu cá nhân 91/2025/QH15** (cấm vẽ dữ liệu Google Places lên bản đồ OSM rẻ hơn, cấm cache chi tiết quán/ETA, và coi toạ độ định vị cá nhân là dữ liệu nhạy cảm nếu chuyển qua proxy nước ngoài).

Một solo dev ở TP.HCM **vẫn vượt được nếu đổi kiến trúc (`PIVOT`)**: bỏ hẳn việc thu thập GPS nhóm qua link Zalo/Messenger và bỏ phụ thuộc live Places Search + Route Matrix Enterprise cho người dùng vãng lai. Thay vào đó, một người chọn `2–10` quận/giao lộ/mốc công cộng, tính công bằng trên Open Stack (MapLibre + OSRM/Valhalla xe máy + dữ liệu mở ODbL) hoặc giới hạn cứng theo hạn mức ngày, rồi xuất thẳng thẻ bình chọn Zalo kèm link mở chỉ đường Google Maps 1 chạm.

---

## 2. Tín hiệu hội tụ từ `DEDUPE` (`T0`, `>= 2` mũi độc lập)

Script kiểm trùng tổng hợp `43` phát hiện có trích dẫn từ `6` mũi `SWEEP` mù nhau (`0` phát hiện bị loại vì thiếu URL/trích dẫn), gom được **8 cụm tín hiệu hội tụ** xuất hiện ở `2–3` mũi độc lập:

| Cụm tín hiệu | Số mũi | Kết luận hội tụ có trích dẫn |
|---|---:|---|
| Thuật toán trung tâm & chi phí API | 3 | Đường chim bay thường rơi giữa sông/cầu ([Reddit/Workarounds](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQEk_NjQvN5RwdhgNpu-fKWKs8JpzrU-KJ3WnA_Rxf9lnmvVlY2ls2bGlZFsf2ztNbZckaaoBzqt33vEi58-97HjfbK1xQmr5J62_Dib8ABQ40w6YhnAw38bfIbklw9IrzTeGA0VwnsvOD0oR6cw18BMR0m6utfOgfp5cK9pjvMKnk-OLb9Echq_nQq_sJzjImJQ43aQxpJQpTukJffSAA==)); phải lọc 2 pha (hình học/isochrone rồi `Route Matrix` `N × K`) ([Algorithms](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQE4Ge3GL4zVGXfiOAmRTaPP9TW13t8imH08Mek-A01dpKGYH1aLnxk9M_lC5s5mtx1Q-9nY0RIFttDQbsLFUbMvHNpwBnZM8X-2tg0kXWj25OwkMCM60pvwY1lbNw0RxEWxjmevsD_iNxKdnWItZJu7hDIQo-CGM64=)). |
| Khoảng trống tự nhiên trên Google Maps | 2 | Google đã khai tử tính năng Group Planning 2018–2019 và không có nút "meet halfway" ([Incumbents](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQEMTG_7_Czg05Xcktr3ecsI8kW8cwWEGFBFI3AZ_WdLSCLuC0uHzZgjSYJEnEgDgTRfwqrlRh390Ptxa6DBQeppXKK6QdqHuLA8BnhVOf5uhKuci1225morrz3_iCCUPFsCo33_g9Nu8M13KzHyhkFM6e4hWSixJGrASznSOtL4MglpUlk1BFjDZAsduQFRFNPOJN96pZs1mVUOTaEN4GmIMQS7dwlgF189zw==)), buộc người dùng đo tay ([Workarounds](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQEO1eMMamyjNFJgsskwpwywy2TxkZh0GqP-1hPBllMCF2SsZLz060y0TI0VGWnBkOJ0Z37IQWRy0tqnHiV44ldVBn3BOaxffjAB_XJrdcpxJC1uvhz31umfVJHxoB1ceVcQqkU2NtvT88yIzR-DnFh6urkMUmLqDcDfJ9s5lIUXA5_JHlfYqvTZWyE1oE3HHxl-oH40Qx7I76rJDda4)). |
| Cách xoay xở tại Việt Nam | 2 | Người dùng TP.HCM/HN tự đoán vùng giáp ranh (Q1/Q3/Phú Nhuận; Ba Đình/Đống Đa/Hoàn Kiếm), lọc `>= 4.0*` rồi gửi poll Zalo hoặc [votedi.vn](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQFuYv811XV4G0k98xOEJCx2FFV1Keuy8kLWWQJQJT5jucOiNt3hN0qTlN1dS2t1Pz2m9uU8vnGDbYg2eo673hrOGtb90FTD-45rwJUtZBzPU1ZRGqezvqtXClM=). |
| Nghẽn cầu sông & khác biệt xe máy/ô tô | 2 | Cầu qua sông Sài Gòn/sông Hồng giờ cao điểm kéo ETA từ `5–10` phút lên `20–45+` phút; xe máy luồn lách khác ô tô và nhóm đi hỗn hợp cần chỗ đậu xe ([HCMC Bridges](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQHYJpaM6cIXHYt_uRiICcyr1QAjiOsn0et2RGp_H74d5t5tjplzqaQE72ak6EG23Vmb7GfJgRxbURBK04f_xKEOaxqz1RAg7XocIIcjlX32CQOzUIH1DvyplzRTYakJGpAZE2MY_2Le_61a3asPPv64MOFhT2jMUEs7ZMi3htWq8nzYtq22437QKm7Qrl1xFOxwu6qFc5APh-8JVFojq4djct5Qaw==)). |
| Thay đổi tính phí SKU 03/2025 | 2 | Google bỏ gói `$200/tháng` gộp chung, chuyển sang hạn mức miễn phí tách lẻ `10k` Essentials / `5k` Pro / `1k` Enterprise ([Pricing Transition](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQHl4vc-oYLSNJYbGqdL3npIXmoerXFirIjTHzj6mOYuhbaWcmjQ4ZGy9DyC7TGBpzK5aopL5CTl9WuyMkbFDv0Kn6Ien8-7z67Ek7huXyPfMt3TgxbvibCbwSAXPtvTcj-B7pgSrxf-OLDuMnTbcKygx7YXH2f0zw==)). |
| Bẫy FieldMask của Places API (New) | 2 | Request tính theo bậc cao nhất trong `X-Goog-FieldMask`; chỉ cần gọi `displayName` đã rơi vào Pro (`$32/1k`), thêm `currentOpeningHours`/`priceLevel` nhảy sang Enterprise (`$35–$40+/1k`) ([FieldMask](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQGbYUjRRiTZj9AXCYzquMn-uDCGkO0--28Rvy78603vuJenvOd4dMMaNKmRFIviQxmShegiTFVQ11Nur5FpRmH0Vqix58KZQz97ohpo2wJSGWKQuzSVSp2QknCAytf6LHze8FcF6jUYVZD6SliF0jQgNX7h5DmFG0_bJGA193ft)). |
| Ma sát WebView Zalo/Messenger | 2 | Link mở trong WebView nội bộ của Zalo/Messenger gặp rào kép xin quyền GPS và người dùng ngại bấm định vị nếu chưa tin tưởng ([WebView UX](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQGYf8mIKu05D6dWjcGNhIBkVVOMxHrv695a5BWu_KG9Q5Tq_KOnlXtc8COFOGRMJzlvJ-j6DvqA3yzTGTlK6_7wTa1hJfgYn4c_FJMoWlXH21Q3L0W02yYF5yc7xyoM2krBVyAnzB27LjGdgfocjgIF2S5SGa8cwacv9sDQpLAontX93ykUxrpDa2NTA6ONHRWY8rrFyCFgI8ABn4l-ZCHmQu9ydXqTXQ8f1sQ=)). |
| Open Stack Isochrone | 2 | `Valhalla` hỗ trợ sẵn Isochrone GeoJSON từ dữ liệu OSM Việt Nam (`.pbf`), không tốn phí theo từng request ([Valhalla](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQHqWPb9nL8GoXfDexRdijs5aeAGFbMJHo2mVutLQWNxezKcP-eR7eHIP_Bldu7USc0sP36YmSY4C1o7qadNW_eDZ-kvmSteQJFTDURRw6g0j6qfi08sY_THk5W_9ErUScG0PeZFMeF3KA==)). |

---

## 3. Kết quả Pha `REFUTE` — Danh sách BỊ GIẾT & Đường cứu (`fix_if_any`)

Cả 4 lăng kính đối kháng (`Pro`) đều trả về `refuted: true` cho ý tưởng gốc (web công khai gọi live Google Maps + rủ `N` người tự chấm GPS):

| Lăng kính | Điều bị giết | Bằng chứng gốc | Đường sửa (`fix_if_any`) |
|---|---|---|---|
| **1. Hành vi (`Group 2`)** | Luồng tạo phòng gửi link vào Zalo chờ `2–10` người tự cấp quyền GPS; giả định retention hàng tuần. | Whatshalfway chỉ đạt `685` ratings trên iOS dù ra mắt từ 2022 ([App Store](https://apps.apple.com/app/whatshalfway/id1571420786)); midPoint. chết ở `1.6/5` ([App Store](https://apps.apple.com/us/app/midpoint/id1115865230)); Zalo SDK đòi cấp quyền vị trí rõ ràng ([Zalo Docs](https://developers.zaloplatforms.com/docs/zmp-sdk/apis/location/get-location)). | Bỏ link mời nhập GPS; chuyển sang **1 người chủ xị** chọn `2–10` quận/giao lộ/mốc quen trong `10` giây rồi copy thẻ kèo gửi Zalo. |
| **2. Kinh tế đơn vị** | Gọi live Google `Places Search (Enterprise/Pro)` + `Route Matrix (TWO_WHEELER)` cho lưu lượng công khai ở ngân sách `$0–$20/tháng`. | Một đợt viral `10k–50k` phiên/ngày tốn `$536–$5.000+/ngày` (3 người × 10 quán = `30` elements Enterprise `$0,45/phiên` + Search `$0,035`); GCP Billing Budget chỉ báo trễ, không tự ngắt ([GCP Billing](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQE0a38u8BUK_iduZOKkmVvPvcZZfTHq5TpkHy3icwjHLgtDZ9pdLnEFwkNEnPFrYGPtDL-idkBPp2f0HKcch1t4MpWv0w4pzZXKytMWYb6Adb3sLaPLiorKY1Pp-2CPaxh_uCSrLh9Phk6CfgXN7NrlXaFSNzYE9aDG2lsqxm1Byue6JVDyra576A==)); QPD cap Enterprise `32/ngày` làm app tắt lịm sau vài phiên. | Chạy Open Stack chi phí cố định (MapLibre + Valhalla/OSRM + OSM/Overture) hoặc tách cứng quota ngày + chế độ BYOK + fallback về deep-link Google Maps miễn phí. |
| **3. Pháp lý & ToS** | Vẽ dữ liệu Google Places/Routes lên MapLibre/OSM; cache tên/giờ/rating/ETA vào Cloudflare KV; thu toạ độ GPS qua Cloudflare Workers sang server Mỹ. | Google Maps ToS `3.2.3(e)` cấm dùng Places/Routes trên bản đồ không phải Google ([ToS](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQFCqPi88mwD8EQhk1EmQrKaeHFKLx2GhFUE3wwBKd52nEeIQxjTdgfczZ1dVh0Z4ZJVns27TcAO-58CcRVVtntduYzkP-UOS5SZK6rLT4o8TxKN3Oyl8HehKD7npkEVyLL4mA==)); `3.2.3(b)` + Service Terms chỉ cho cache `place_id` và `lat/lng` 30 ngày ([Specific Terms](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQF609oN3sOYyLZH5vVaWuuItQLhfmBtrSJZlLTo4Gvpu7y5WD80iGOxdzTigHpUHWXtjs6M7h606cVMCPiiWvyfroImEb36GtdsTcl9njRMbOcP-48QDIfDLZhLgeysMGBotmfx5rf5Mjqk16ccwU2RTsz1JxJniok_vZw9fUbdXT8aBuQhl5asnw==)). NĐ `356/2025/NĐ-CP` Điều 4(1)(h) xếp vị trí định vị là **dữ liệu nhạy cảm**, Điều 41 cắt miễn trừ hộ nhỏ, Luật `91/2025/QH15` Điều 20(1)(c) áp hồ sơ chuyển dữ liệu xuyên biên giới 60 ngày ([Luật 91/2025](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQHAfattBII9nXjzQO8TNI8UT_YQUqge6Ik3NfpuZg4ldil9uLceCqcxpz6GHdY4MQcS8TO0fzuGNoL23TdlqsrvkX2MQiclE-IaiGKeTDlLgU3vaI4Fm60ahN1O6l6hSydcy6zXJxEu7PIGFcYgWgH636i1NF-TsG6DvNpNbXeuwcRJ-plLkGZSCAOoZQEMutRn0kKB2OUOz4fs)). | Không dùng `navigator.geolocation`, không tài khoản, không proxy giữ/chuyển GPS; chỉ cho chọn mốc công cộng/giao lộ ngay trên trình duyệt, dùng dữ liệu ODbL/mở (hoặc chỉ mở outbound `google.com/maps/...` khi bấm xem quán). |
| **4. Khác biệt hoá (`Group 3`)** | Sản phẩm chỉ "chấm trung tâm rồi tìm cafe/nhà hàng ở giữa". | Google Maps đã có Collaborative Lists + emoji vote từ 2023 ([Google Blog](https://blog.google/products/maps/google-maps-updates-november-2023/)) và mở rộng **Ask Maps** (Gemini) ra `>200` quốc gia/vùng lãnh thổ ngày 16/11/2026 ([Google Blog 2026](https://blog.google/products/maps/new-ask-maps-features-holiday-travel-prep-2026/)). | Chỉ sống ở khe hẹp mà Google Maps chưa có nút 1-chạm: **công bằng thời gian chạy xe máy qua cầu/sông cho N mốc** + xuất thẳng danh sách poll Zalo. |

---

## 4. Kinh tế đơn vị & Kiến trúc đề xuất cho `v1`

### So sánh chi phí Google Maps Wrapper vs Open Stack (`N=3` mốc, `K=6` quán ứng viên)

| Quy mô/tháng | Pure Google Maps (Pro Search + Matrix `TWO_WHEELER`) | Open Stack (MapLibre + OSM/Overture + Valhalla/Static Matrix) + Outbound Google Maps Link |
|---|---:|---:|
| `1.000` phiên | `$0` (nếu cắt `rating`/`openingHours`/`TWO_WHEELER` để né trần `1k` Enterprise) hoặc `>$0` vượt trần Enterprise | `$0–$5` (Cloudflare Pages miễn phí + 1 VPS nhỏ hoặc tĩnh JSON ma trận phường/quận) |
| `10.000` phiên | `~$160–$450+/tháng` (vượt xa trần `5k` Pro Search `$32/1k` và `1k` Enterprise Matrix) | `$5–$15/tháng` (chi phí cố định, **không tăng theo lượt bấm**) |
| `100.000` phiên (viral) | `>$3.000–$10.000+/tháng` (vỡ trần `$20/tháng` trong vài giờ) | `$15–$25/tháng` hoặc `$0` nếu tính toán phía client trên đồ thị nhẹ / precomputed |

**Ghi chú kỹ thuật kiểm chứng cho Routes & Places API:**
- `computeRouteMatrix` hỗ trợ `TWO_WHEELER` tại Việt Nam (`VN, Vietnam`) nhưng đẩy toàn bộ element sang bậc **Enterprise (`$15/1k`)** và giới hạn tối đa `625` element (`100` nếu dùng `TRAFFIC_AWARE_OPTIMAL`) ([Routes Limits](https://developers.google.com/maps/documentation/routes/get-route-matrix), [Two-Wheeler](https://developers.google.com/maps/documentation/routes/supported-two-wheeler-countries)).
- Link chỉ đường `https://www.google.com/maps/dir/?api=1&destination=...` và `Maps Embed API` (`iframe`) hoàn toàn **miễn phí và không giới hạn lượt gọi** ([Maps URLs](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQERfhApiKEsYb5iKxxLnu7wOGQSH7k9hF7fhLlaDgRmQGuyssmIHgVbevxTJx_FtZk0K6kTzKVQtRoxIFHQwk6iBpLQBhGtrLqJmQLhr8Rhpe3G639DmsDHdV3lEGFGQXX0AZXEkA0B2AoAH18AGlMADLEIiD7C), [Embed Cap](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQEWT0nVGRx91ratxhme_qaSI2Xu0_cn_MInvwADgQgtAz6tc_u__M_PrwLIu2vLIAXrYoNFaAJzJVePIL7LnwCBc9u0-eASDZD47IBuIybVPQODNLZ647ZKjwcsKTZf-vRstDi6ujasMzcnrdwSLmm_22qWzqSl0uM=)).

### Kiến trúc khuyến nghị cho `v1` (`PIVOT`)
1. **Chế độ mặc định `$0–$10/tháng` (Zero-Bill-Bomb, Zero-ToS-Violation):**
   - Bản đồ hiển thị bằng `MapLibre GL JS` + nền/POI từ OpenStreetMap / Overture Maps (hiển thị rõ attribution ODbL/OSM). Tuyệt đối không vẽ dữ liệu Google Places/Routes lên MapLibre.
   - Người chủ xị chọn `2–10` mốc công cộng (quận/phường/giao lộ/landmark lớn tại TP.HCM hoặc Hà Nội; **không thu GPS cá nhân**).
   - Thuật toán 2 pha: Pha 1 tìm giao vùng công bằng theo đường bộ/xe máy (Minimax + Sum ETA trên đồ thị hoặc ma trận thời gian giữa các giao lộ/cầu sông, tránh rơi giữa sông Sài Gòn); Pha 2 lọc top `6–8` quán theo loại (`cafe`, `restaurant`, `tea_house`, `bar`, `coworking_space`, `park`, `movie_theater`, hoặc tự nhập).
   - Chốt kèo: Copy thẻ tóm tắt cho Zalo/Messenger + mở nút **"Mở trên Google Maps / Chỉ đường 1 chạm"** qua `google.com/maps/dir/?api=1&...` (miễn phí 100%).
2. **Tuỳ chọn nâng cao (nếu Duy vẫn muốn dùng dữ liệu quán Google Maps ở `v1`):**
   - Hoặc chuyển toàn bộ map + danh sách quán sang Pure Google Maps (`Maps Embed` + `Places UI Kit`) sau cổng `Cloudflare Turnstile` + hard `QPD` cap rất thấp (`<= 100` phiên/ngày, chấp nhận tắt tính năng tìm quán tự động sang fallback link Google Maps khi chạm trần ngày), hoặc hỗ trợ **BYO API Key** cho người dùng chuyên sâu.

---

## 5. Phạm vi `v1` đề xuất (`1–2 tuần`) vs `Non-Goals`

- **Làm ở `v1`:**
  - Giao diện Web/PWA mobile-first cho 1 người chọn `2–10` mốc xuất phát (danh sách mốc nhanh TP.HCM/HN + thả ghim bản đồ không cần GPS).
  - Bộ chọn loại địa điểm rõ ràng (`Cafe`, `Nhà hàng / Quán ăn`, `Trà sữa / Dessert`, `Bar / Pub`, `Coworking`, `Công viên`, `Rạp phim`, + từ khoá tuỳ chỉnh).
  - Xếp hạng địa điểm theo độ cân bằng thời gian di chuyển (`Max ETA` & `Chênh lệch ETA` giữa người xa nhất và gần nhất, ưu tiên tách tuyến qua cầu sông).
  - Nút copy tóm tắt gửi nhóm Zalo + nút mở chỉ đường Google Maps từng chặng miễn phí.
- **Cố tình KHÔNG làm ở `v1` (`Non-Goals`):**
  - Không tạo tài khoản, không lưu lịch sử vị trí lên database, không gọi `navigator.geolocation` tự động trong WebView.
  - Không làm phòng chat / bình chọn realtime nhiều người tự chấm GPS.
  - Không lộ API key Google trả tiền theo lượt cho lưu lượng không xác thực.

---

## 6. Chưa xác minh được

- **Phương pháp này không tìm thấy** bảng giá USD đầy đủ theo từng bậc khối lượng (`>100k`) trực tiếp từ HTML gốc của trang Google Maps Pricing cho mọi SKU `Places (New)` và `Routes`; phần lớn dẫn chứng giá lấy qua bản tóm tắt search grounding và các link `vertexaisearch.cloud.google.com` (sandbox không cho tải HTTP trực tiếp để giải nén URL gốc).
- **Chưa kiểm chứng trực tiếp** phân loại SKU chính xác của ba trường `places.rating`, `places.userRatingCount`, và `places.photos` do các bản tóm tắt tìm kiếm mâu thuẫn giữa `Pro` và `Enterprise` (`photos` có nguồn ghi `Essentials` + tính phí ảnh riêng, nguồn ghi `Enterprise + Atmosphere`).
- **Chưa kiểm chứng thực địa** xem `Ask Maps` trên Google Maps iOS/Android tại Việt Nam (tài khoản `vi-VN`) đã bật đầy đủ ở TP.HCM hay chưa, và tỷ lệ sai số thực tế của `ChatGPT`/`Gemini` khi gợi ý quán tránh kẹt cầu sông Sài Gòn lúc `17:30`.
- **Chưa đo thực nghiệm** mật độ và độ tươi của quán `cafe`/`nhà hàng` tại TP.HCM trên dữ liệu mở `OSM / Overture` so với `Google Places` (nguy cơ quán đã đóng cửa cao hơn trên OSM).
- **Chưa đọc trực tiếp toàn văn PDF/HTML gốc** trên `vbpl.vn` và `congbao.chinhphu.vn` cho Luật `91/2025/QH15` và Nghị định `356/2025/NĐ-CP` (đối chiếu qua tin chính thức `chinhphu.vn`, `phapluat.gov.vn` và báo chí trong nước; tuyệt đối không trích `hethongphapluat.com`).
