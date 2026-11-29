---
stage: 00-discovery
date: 2026-11-29
status: pass
decision: PIVOT (Conditional GO on Open Stack + Google Maps Outbound Deep-Link)
reviewer: Same vendor, same priors — no external verifier ran.
---

# PRODUCT-BRIEF — midspot (S0 Discovery)

> **Quyết định S0:** **`PIVOT` (đi tiếp có điều kiện).** Khai tử hướng gọi live Google Maps APIs cho công chúng và bỏ phòng mời bạn bè tự bấm GPS; xoay sang **Web/PWA một-người-nhập-mốc-công-cộng** tính công bằng xe máy qua cầu sông trên Open Stack (`$0–$15/tháng`) và mở chỉ đường Google Maps 1 chạm. Xem dẫn chứng đầy đủ tại [RESEARCH-REPORT.md](RESEARCH-REPORT.md) và [LEGAL-SCREEN.md](LEGAL-SCREEN.md).

## 1. Chẩn đoán `ecc:product-lens` (7 câu hỏi cốt lõi)

1. **Sản phẩm này dành cho ai?**
   Người chủ xị hẹn nhóm (`2–8` người) tại TP.HCM / Hà Nội đang phân tán ở nhiều quận khác nhau (ví dụ Quận 7, Bình Thạnh, Tân Bình, Thủ Đức) và hay đi xe máy.
2. **Nỗi đau thật là gì? (Đo bằng workaround)**
   Nhóm phải đoán vùng giáp ranh (Quận 1/Quận 3/Phú Nhuận), tự bấm *"Đo khoảng cách"* trên Google Maps, mở tab tìm quán `>= 4.0*` rồi thả link vào poll Zalo/Messenger. Đoạn đường chim bay thường rơi xuống sông Sài Gòn hoặc bị kẹt ở cầu giờ cao điểm, còn Google Maps lại bỏ tính năng Group Planning từ 2018–2019 và chưa có nút "tìm quán ở giữa `N` điểm".
3. **Vì sao làm lúc này (`Why Now`)?**
   - Khoảng trống rõ hơn khi Google Maps vẫn chưa có nút midpoint cho `N` điểm, nhưng đồng thời **Ask Maps (Gemini)** vừa phủ `>200` quốc gia (11/2026) và bảng giá Google Maps Platform (03/2025) cắt gói miễn phí gộp `$200` xuống còn `1k–5k–10k` theo từng SKU.
   - Bối cảnh pháp lý/chi phí 2026 ép bỏ lối làm wrapper API công khai: chỉ những tool **stateless + Open Stack + deep-link sang Google Maps** mới giữ được hóa đơn `$0–$15/tháng` và tránh rủi ro ToS/dữ liệu vị trí nhạy cảm.
4. **Phiên bản 10-star (không giới hạn nguồn lực)?**
   Chủ xị gõ 4 quận + giờ hẹn `18:30`, app tính ngay giao vùng xe máy thực tế tránh tắc cầu, xếp hạng 5 quán cafe/nhà hàng hợp gu có chỗ gửi xe máy/ô tô, hiện ETA công bằng từng người, copy 1 thẻ bình chọn vào Zalo và mỗi người bấm 1 chạm là mở Google Maps chỉ đường tới quán.
5. **MVP nhỏ nhất (`v1`, 1–2 tuần) để kiểm chứng luận điểm?**
   - Một màn hình Web/PWA mobile-first cho 1 người chọn `2–10` mốc công cộng (quận/phường/giao lộ/landmark hoặc thả ghim trên bản đồ, **không xin GPS**).
   - Chọn loại địa điểm (`Cafe`, `Nhà hàng / Quán ăn`, `Trà sữa / Dessert`, `Bar / Pub`, `Coworking`, `Công viên`, `Rạp phim`, hoặc từ khoá tuỳ chỉnh).
   - Hiển thị top `5–8` điểm gợi ý quanh vùng trung tâm cân bằng ETA (Minimax + Sum ETA, tách tuyến qua cầu sông) trên `MapLibre` + dữ liệu mở OSM/Overture (hoặc Google Maps chế độ BYOK/quota cứng nếu Duy chọn ở S1), kèm nút **"Copy thẻ gửi Zalo"** và **"Mở Google Maps / Chỉ đường"** (`google.com/maps/dir/?api=1&...`).
6. **Chống mục tiêu (`Non-Goals` — CỐ TÌNH KHÔNG làm ở `v1`):**
   - Không làm phòng realtime nhiều người tự bấm GPS trong Zalo/Messenger WebView (giảm drop-off và né Luật `91/2025` / `NĐ 356/2025`).
   - Không trộn dữ liệu Google Places/Routes lên bản đồ `MapLibre`/`OSM` và không cache chi tiết quán Google vào KV/DB (tuân thủ ToS `3.2.3`).
   - Không tạo tài khoản, không lưu lịch sử người dùng, không mở API Google trả tiền không giới hạn cho lưu lượng ẩn danh.
7. **Làm sao biết nó chạy tốt? (Mục tiêu đo sơ bộ cho S1):**
   `>= 40%` phiên nhập đủ `>= 2` mốc đi tới hành động **"Copy thẻ kèo"** hoặc **"Mở Google Maps chỉ đường"**, và tỷ lệ lỗi/bỏ ngang trên màn hình mobile `< 15%`.

---

## 2. Web-First Gate (`docs/stages.md`)

- **Nền tảng chọn:** **Web / Standalone PWA** (`Mức 0` — stateless).
- **Lý do:** Nhu cầu tìm quán họp nhóm là tác vụ phát sinh theo dịp ngay trong lúc chat Zalo/Messenger; không người dùng nào muốn tải thêm app native `50 MB` chỉ cho một buổi hẹn cuối tuần (bằng chứng: Whatshalfway đứng đầu App Store chỉ có `685` đánh giá sau 4 năm). Không cần API phần cứng hay quyền OS đặc thù mà trình duyệt chặn.

---

## 3. Kiểm chéo T2 (`Chéo-phòng`: Legal & SWE/Design đặt câu hỏi)

- **Câu hỏi từ Phòng Legal:** *"Nếu người dùng mở link chia sẻ kết quả trên Zalo, dữ liệu địa điểm có bị coi là thu thập dữ liệu vị trí nhạy cảm theo NĐ `356/2025` không?"*
  **Trả lời trong brief:** Không gọi `navigator.geolocation`, không tài khoản, không lưu IP/toạ độ về DB; người dùng chỉ chọn **mốc công cộng / quận / giao lộ** trên trình duyệt và chia sẻ thẻ chữ hoặc danh sách quán công khai (chi tiết tại [LEGAL-SCREEN.md](LEGAL-SCREEN.md)).
- **Câu hỏi từ Phòng SWE/Design:** *"Nếu dùng Open Stack (OSM/Overture) thay Google Places, làm sao tránh gợi ý nhầm quán đã đóng cửa lâu ngày?"*
  **Trả lời trong brief:** Dữ liệu mở OSM tại Việt Nam có rủi ro quán đóng cửa/thiếu giờ mở cửa (đã ghi ở mục chưa xác minh được của [RESEARCH-REPORT.md](RESEARCH-REPORT.md)); vì vậy mỗi thẻ quán phải gắn link **"Kiểm tra giờ mở & ảnh trên Google Maps"** 1 chạm để người dùng xác nhận trực tiếp trước khi chốt kèo.

---

## 4. Chưa xác minh được (đưa sang S1 nếu Duy duyệt `PIVOT`)

- Tỷ lệ quán cafe/nhà hàng còn sống và độ phủ thuộc tính loại hình (`cafe`, `nhà hàng`, `bar`, `coworking`) trên dữ liệu mở `OSM / Overture` tại TP.HCM.
- Mức độ hài lòng thực tế khi dùng `Ask Maps` (Gemini) bằng tiếng Việt tại TP.HCM so với luồng chọn `N` mốc trên Midspot.
- Quyết định cuối của Duy ở S1 giữa: **(A) Thuần Open Stack + Outbound Google Maps Links (`$0–$15/tháng`)** hay **(B) Pure Google Maps (`Maps Embed` / `Places UI Kit`) + Hard QPD Cap / BYOK**.

---

## 5. Phân công UI/UX với Codex (Duy chốt 2026-11-29)

- Phần UI/UX web sẽ do **Codex** thực hiện ở S2/S3 theo hợp đồng bàn giao tại [CODEX-UI-HANDOFF.md](../../docs/CODEX-UI-HANDOFF.md); khi tới S2 (sau khi chốt S1 và `src/contracts/midspot.ts`), Gemini sẽ soạn prompt chi tiết cho Codex và tiếp quản toàn bộ khâu ghép logic, kiểm định Playwright 7 khung nhìn (`LUẬT 13 · 13b · 15`) và mở PR.
