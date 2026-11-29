# Deep Research Prompt — Midspot (S0 Discovery)

> Copy toàn bộ phần bên dưới dấu gạch ngang để chạy phiên Deep Research (hỗ trợ chạy đa luồng theo 4 pha `SWEEP -> DEDUPE -> REFUTE -> JUDGE`). Mọi dẫn chứng phải là nguồn thật có URL + trích dẫn nguyên văn; tuyệt đối không tự điền giá API hoặc điều khoản chưa kiểm chứng.

---

## Nhiệm vụ

Nghiên cứu tính khả thi thị trường, pháp lý/ToS, thuật toán, UX và kinh tế đơn vị cho ý tưởng sản phẩm **Midspot**: một công cụ web/mobile-web dùng Google Maps cho phép người dùng nhập `N` địa điểm xuất phát (`N = 2..10`), tìm điểm hoặc vùng trung gian công bằng giữa `N` địa điểm đó, và lọc các địa điểm gặp mặt theo loại hình mong muốn (`cafe`, `nhà hàng`, `quán ăn`, `bar/pub`, `coworking`, `công viên`, `rạp phim`, hoặc loại tuỳ chọn).

Bối cảnh người làm:
- 1 solo PM/dev đặt tại TP.HCM, Việt Nam.
- Mục tiêu sản phẩm đơn giản, chi phí vận hành thấp (`$0–$20/tháng`), ưu tiên Web/PWA-first (không bắt tải app).
- Cần một kết luận trung thực để quyết định làm MVP trong 1–2 tuần, xoay hướng (`PIVOT`), hoặc bỏ (`KILL`) ngay ở cổng S0 Discovery.

---

## Hiệu chỉnh & Hợp đồng bằng chứng (Bắt buộc)

1. **Hiệu chỉnh sản phẩm Tiện ích (`Consumer Utility`):**
   - Không đánh giá theo cảm tính "ý tưởng nghe hay". Xếp loại khoảng trống thị trường vào đúng 1 trong 5 nhóm:
     1. Đã có, chỉ phân phối kém (bài toán marketing).
     2. Cần nhưng không muốn dùng (cái bẫy chết người — ví dụ app có trên store nhưng rất ít người mở lại).
     3. Chỉ là một feature, không phải product độc lập (nguy cơ bị Google Maps / app bản đồ nuốt).
     4. Có nhu cầu thật nhưng bị chặn bởi rào cản kỹ thuật, chi phí API, hoặc pháp lý.
     5. Đã có ở thị trường ngoài nhưng còn trống hoặc gãy UX tại bối cảnh Việt Nam / Đông Nam Á.
2. **Workaround là bằng chứng, lời phàn nàn thì không:**
   - Phải phân biệt rạch ròi giữa người nói *"ước gì có app này"* và người thực sự mô tả cách họ đang tự xoay xở (`workaround`).
3. **Chuẩn trích dẫn:**
   - Mọi số liệu, lượt cài/đánh giá, bảng giá SKU, giới hạn miễn phí, và điều khoản Google Maps Platform ToS bắt buộc kèm **URL nguồn gốc** + **trích dẫn nguyên văn**.
   - Cấm bịa URL, API endpoint, mức giá, hoặc điều khoản pháp lý.
   - Bắt buộc tìm bằng **tiếng Việt trước** cho hành vi người dùng và bối cảnh đô thị Việt Nam, sau đó đối chiếu nguồn **tiếng Anh**.
   - Mọi phần không kiểm chứng được phải ghi thẳng vào mục **Chưa xác minh được**.

---

## Pha 1 — `SWEEP` (6 mũi nghiên cứu độc lập, mù với nhau)

Nếu chạy bằng nhiều agent song song, giữ 6 mũi hoàn toàn độc lập ở pha này (mũi sau không đọc kết quả mũi trước):

### Mũi 1 — Đối thủ trực tiếp, gián tiếp & Lý do chết / bị bỏ rơi (`EN + VI`)
- Quét các sản phẩm đã tồn tại: `MeetWays`, `Whatshalfway`, `Midpoint`, `FairMeeting`, `WhereToMeet`, `Tripmatch`, tính năng chia sẻ danh sách / bình chọn địa điểm sẵn có trong `Google Maps`, `Apple Maps`, và các công cụ/mini-app tương tự tại Việt Nam (Zalo Mini App, web tool nội địa, hoặc tool của cộng đồng dev).
- Thu thập số liệu có thật: traffic/tình trạng sống còn, số lượt đánh giá và điểm sao trên App Store / Google Play / Product Hunt / Chrome Web Store (nếu có), ngày cập nhật gần nhất.
- Phân tích review 1–3 sao và phản hồi cộng đồng để tìm mẫu lỗi lặp lại: UX nhập liệu rườm rà, tính sai điểm trung gian theo đường chim bay, gợi ý quán đóng cửa/kém chất lượng, hoặc nhóm chat quay lại dùng Zalo/Messenger cho nhanh.

### Mũi 2 — Bằng chứng Workaround thật của người dùng (`EN + VI`)
- Tìm trên Reddit, Hacker News, Threads, TikTok, Facebook groups, diễn đàn/blog Việt Nam các tình huống nhóm 3–8 người tìm chỗ hẹn ở giữa (nhóm bạn rải rác nhiều quận ở TP.HCM/Hà Nội, hẹn đối tác, cặp đôi ở hai đầu thành phố, nhóm chạy bộ/học nhóm).
- Ghi nhận chính xác người dùng đang dùng workaround gì: tự chấm ghim trên Google Maps, nhìn bản đồ đoán quận trung tâm, thả link quán vào poll Zalo/Messenger, dùng Google Sheets, hay hỏi AI (`ChatGPT` / `Gemini`) gợi ý quán giữa 2–3 quận.
- Đếm tỷ lệ case mô tả workaround cụ thể so với case chỉ than phiền chung chung.

### Mũi 3 — Chi phí Google Maps Platform (2025–2026), Điều khoản ToS & Kiến trúc thay thế (`Pháp lý đi trước code`)
- Tra cứu bảng giá và chính sách free tier mới nhất (kể cả thay đổi cơ chế free cap theo SKU từ 2025 nếu có) của từng API cần dùng:
  - `Maps JavaScript API` (Dynamic Maps vs Embed)
  - `Places API (New)`: `Autocomplete` (Session-based vs Per-Request), `Nearby Search` / `Text Search` phân tầng field mask (`Essentials` / `Pro` / `Enterprise`)
  - `Routes API` / `Route Matrix API` (Traffic-aware vs non-traffic, số phần tử `origins × destinations`)
  - `Geocoding API`
- Đọc kỹ **Google Maps Platform Terms of Service (đặc biệt Section 3.2.3 Restrictions Against Misusing the Services)**:
  - Quy định về **No Caching** (có được cache `place_id`, toạ độ, tên quán không, giữ tối đa bao lâu?).
  - Quy định về **No Use With Non-Google Maps** (cấm tuyệt đối hiển thị dữ liệu Google Places hoặc Routes lên nền bản đồ OSM/MapLibre/Leaflet?).
  - Quy định về attribution, logo Google, link mở sang Google Maps.
- So sánh trực tiếp 3 phương án kiến trúc dữ liệu:
  1. **Pure Google Maps Platform** (Maps JS + Places New + Routes).
  2. **Open Stack** (OpenStreetMap + MapLibre + Valhalla/OSRM isochrone + dữ liệu POI thay thế như OSM Overpass / Foursquare / Mapbox).
  3. **Hybrid nhẹ + Deep-link** (nhận toạ độ/link, lọc nhẹ, mở chỉ đường trực tiếp qua `google.com/maps/dir/...`).
- Kiểm tra tuân thủ dữ liệu vị trí cá nhân tại Việt Nam theo **Luật Bảo vệ dữ liệu cá nhân 91/2025/QH15** và **Nghị định 356/2025** (nếu thiết kế **stateless**: không tạo tài khoản, không lưu lịch sử vị trí lên DB, mọi toạ độ nằm trong URL hash hoặc bộ nhớ phiên thì giảm được nghĩa vụ gì?).

### Mũi 4 — Thuật toán điểm trung gian & Công bằng theo thời gian di chuyển (`Travel-Time Fairness`)
- So sánh các bài toán toán học tìm điểm giữa cho `N` điểm:
  - `Geographic Centroid` (trung bình toạ độ / spherical midpoint)
  - `Geometric Median` (Weiszfeld — tối thiểu hoá tổng khoảng cách)
  - `Minimax` (tối thiểu hoá quãng đường/thời gian dài nhất của người xa nhất — giảm độ lệch công bằng giữa các thành viên)
- Đánh giá các ca gãy đặc thù ở đô thị Việt Nam (TP.HCM, Hà Nội): bị chia cắt bởi sông/cầu (Thủ Thiêm, Sài Gòn, Bình Triệu, Chương Dương), đường một chiều, vòng xoay, kẹt xe giờ cao điểm, và sự khác biệt giữa **xe máy** (`TWO_WHEELER`) với **ô tô** (`DRIVE`).
- Xác minh chính xác tài liệu `Google Routes API`: chế độ `TWO_WHEELER` có hỗ trợ tính tuyến và thời gian di chuyển thực tế tại Việt Nam không, và `computeRouteMatrix` giới hạn tối đa bao nhiêu phần tử mỗi request?
- Thiết kế thuật toán 2 pha để vừa công bằng theo ETA vừa không đốt tiền API:
  - Pha thô (`$0` hoặc chi phí cực thấp): tính điểm trọng tâm + lọc vùng ứng viên / isochrone.
  - Pha tinh: chỉ gọi Places Search lấy top `K` quán (ví dụ `K = 5..8`) theo loại địa điểm, rồi gọi `Route Matrix` cho đúng `N × K` cặp (hoặc ít hơn) để xếp hạng theo độ chênh ETA (`max(ETA) - min(ETA)` và `sum(ETA)`).

### Mũi 5 — UX nhập `N` địa điểm, Chọn loại địa điểm & Luồng chốt kèo nhóm
- So sánh 2 luồng nhập liệu cốt lõi:
  - **Chế độ Host nhập hộ (1 người làm trong 30 giây):** Dán hoặc gõ `N` địa chỉ, chọn tên quận/landmark, hoặc dán link chia sẻ vị trí từ Google Maps/Zalo.
  - **Chế độ Group Room không cần đăng nhập:** Host tạo link phòng gửi vào nhóm Zalo/Messenger; từng người mở link, bấm "Lấy vị trí hiện tại" hoặc thả ghim trên bản đồ, danh sách cập nhật realtime.
- Thiết kế bộ chọn **loại địa điểm** (`Place Type Picker`) rõ ràng, khớp thói quen người Việt và map chính xác sang `includedTypes` của Google Places API (New): Cafe làm việc / chill, Nhà hàng / Quán ăn, Trà sữa / Ăn vặt, Bar / Pub, Coworking, Công viên, Rạp phim, Karaoke, và ô nhập tuỳ chỉnh (`Text Search`).
- Xác định 3–4 bộ lọc thật sự giúp chốt kèo nhanh (đang mở cửa tại giờ hẹn, rating tối thiểu, mức giá, ngoài trời/yên tĩnh/chỗ đậu xe nếu API trả về đáng tin cậy).
- Thiết kế màn hình kết quả chốt kèo: bảng/thẻ so sánh ETA của từng người tới từng quán, nút copy tóm tắt kèo gửi lại nhóm chat, và nút mở chỉ đường Google Maps 1 chạm cho từng người.

### Mũi 6 — Kiến trúc Solo-Dev, Chống đốt tiền API & Kinh tế đơn vị (`Unit Economics`)
- Tính chi phí dự kiến theo từng SKU cho 3 mức lưu lượng: **1.000 phiên/tháng**, **10.000 phiên/tháng**, và **100.000 phiên/tháng** (nêu rõ giả định `N` trung bình, số ký tự autocomplete, số lần search lại, số phần tử Route Matrix mỗi phiên).
- Thiết kế hàng rào chống bot/scraper/abuser trên web public dùng Google Maps API:
  - Backend proxy (ví dụ `Cloudflare Workers`) giấu server-side API key (`Places` / `Routes`), tách riêng key browser restricted (`Maps JS`) theo HTTP Referrer.
  - `Cloudflare Turnstile`, rate limit theo IP + session token, cap cứng `N <= 8` và `K <= 6`, không tự động trigger Route Matrix mỗi lần kéo bản đồ (bắt buộc nhấn nút xác nhận hoặc debounce chặt).
  - Hard-cap ngân sách / kill-switch tự chuyển sang chế độ fallback hoặc tạm dừng khi chạm ngưỡng chi phí ngày/tháng.
- Đánh giá tính khả thi tài chính ở ngưỡng solo dev (`$0–$20/tháng`): miễn phí có quota làm sản phẩm cộng đồng/portfolio, BYO API key cho power user, gói pro theo lượt/nhóm lớn, hay affiliate đặt bàn/voucher có thực tế tại VN không.

---

## Pha 2 — `DEDUPE` (Gộp trùng & Tín hiệu hội tụ)

- Gộp toàn bộ phát hiện trùng nhau từ 6 mũi trên thành danh sách duy nhất theo chủ đề (Đối thủ, Workaround, Chi phí/ToS, Thuật toán, UX, Kinh tế đơn vị).
- Đánh dấu rõ những phát hiện xuất hiện độc lập ở **từ 2 mũi trở lên** — đây là tín hiệu có độ tin cậy cao nhất.

---

## Pha 3 — `REFUTE` (Phản biện để GIẾT ý tưởng — kèm `fix_if_any`)

Áp dụng 4 lăng kính đối kháng độc lập; mặc định giả định **`refuted = true`** (ý tưởng chết ở góc này) trừ khi có bằng chứng đủ mạnh lật lại. Nếu giết được, bắt buộc chỉ ra `fix_if_any`:

1. **Lăng kính Hành vi (`Behavioral`):** *"Nhóm bạn sẽ không mở một web riêng chỉ để tìm quán ở giữa — nhắn 'nay ngồi quận 1/quận 3 nhé' rồi thả link Google Maps vào Zalo nhanh hơn 5 lần."*
2. **Lăng kính Kinh tế đơn vị (`Unit Economics`):** *"Một video review lên xu hướng trên TikTok/Threads kéo 50.000 lượt dùng trong 1 ngày sẽ làm tiền Google Maps `Places` + `Route Matrix` tăng vọt vượt xa `$20/tháng` và giết ví solo dev trước khi kịp kiếm đồng nào."*
3. **Lăng kính Pháp lý & ToS (`Legal / Platform Risk`):** *"Dùng dữ liệu Google Places hiển thị lên bản đồ rẻ hơn (OSM/MapLibre) là vi phạm Google Maps ToS; còn dùng thuần Google Maps thì đắt; lưu địa điểm nhóm người là dính rủi ro dữ liệu cá nhân."*
4. **Lăng kính Khác biệt hoá (`Commodity / Feature Risk`):** *"Google Maps đã có Shared Lists / Group Planning, hoặc bất kỳ LLM nào kèm plugin bản đồ cũng trả lời được 'tìm quán cafe ở giữa Quận 7, Tân Bình, Bình Thạnh' trong 10 giây — Midspot không có lý do tồn tại riêng."*

---

## Pha 4 — `JUDGE` & Cấu trúc đầu ra bắt buộc

Trả lời thẳng thắn, không nịnh đề bài. Trình bày báo cáo cuối gồm đúng các phần sau để đưa thẳng vào hồ sơ S0 Discovery (**PRODUCT-BRIEF** và **LEGAL-SCREEN**):

1. **Phán quyết (`GO` / `PIVOT` / `KILL`) + Tóm tắt 5 dòng:** Trả lời trực diện câu hỏi bắt buộc: *"Tại sao chưa có sản phẩm nào chiếm lĩnh hẳn bài toán này — và một solo dev ở TP.HCM có vượt được rào cản đó không?"*
2. **Bảng tổng hợp tín hiệu hội tụ (từ `DEDUPE`):** Liệt kê phát hiện xuất hiện ở `>= 2` mũi kèm URL + trích dẫn.
3. **Danh sách ý tưởng / hướng đi BỊ GIẾT:** Nêu rõ từng phương án/tính năng bị loại ở pha `REFUTE`, lý do chết và điều kiện duy nhất để cứu (`fix_if_any`).
4. **Kiến trúc & Thuật toán khuyến nghị cho v1:** Chọn rõ 1 phương án map/API stack tối ưu giữa chi phí, ToS và độ chính xác theo ETA thực tế (đặc biệt ở đô thị có sông/cầu và xe máy như TP.HCM).
5. **Đề xuất MVP Scope (`v1` làm trong 1–2 tuần) vs `Non-Goals` (cố tình không làm ở `v1`):** Danh sách tính năng tối thiểu giải quyết đúng nỗi đau lõi, kèm ước tính chi phí API cho `1.000` và `10.000` phiên/tháng.
6. **Sàng lọc Pháp lý & ToS (tách 3 cột bắt buộc):**
   - **Sự kiện đã xác minh (có URL + quote):** Google Maps ToS, giá/hạn mức SKU, quy định liên quan.
   - **Vùng xám:** Các điểm điều khoản chưa rõ cách áp dụng cho web tool stateless.
   - **Câu hỏi cần luật sư / kiểm tra thêm:** (Ghi rõ agent không phải luật sư).
7. **Mục `Chưa xác minh được` (bắt buộc):** Liệt kê toàn bộ câu hỏi chưa tìm thấy nguồn sơ cấp đáng tin cậy, ghi rõ *"phương pháp này không tìm thấy"* thay vì suy đoán.
