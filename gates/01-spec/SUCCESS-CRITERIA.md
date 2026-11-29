---
stage: 01-spec
date: 2026-11-29
status: pass
owner: Data + PM
---

# SUCCESS-CRITERIA — midspot (S1 Spec)

> Mỗi chỉ số dưới đây trả lời thẳng **một câu hỏi quyết định** sau khi ra mắt `v1` (`docs/departments.md` §Phòng Data). Không giữ chỉ số chỉ để ngắm.

| Chỉ số | Ngưỡng mục tiêu (`v1`) | Nếu ĐẠT hoặc VƯỢT -> Làm gì | Nếu THẤP HƠN hoặc VI PHẠM -> Làm gì |
|---|---|---|---|
| **Tỷ lệ hoàn tất chốt kèo** (`(zalo_card_copied + gmaps_dir_opened) / midpoint_searched`) | `>= 40%` trong 14 ngày đầu | Giữ nguyên luồng 1-người-nhập-mốc; cân nhắc mở thêm preset thành phố/tính năng chia sẻ link kết quả ở `v1.1`. | Kiểm xem người dùng rớt ở khâu chọn quán (do thiếu rating/ảnh trên Pro SKU) hay khâu WebView Zalo; mở lại S1 để cân nhắc `Places UI Kit` hoặc `BYOK`. |
| **Hoá đơn GCP hàng tháng** | `= $0.00 / tháng` (tuyệt đối `0` phát sinh vượt miễn phí) | Giữ nguyên ngưỡng `QPD` hiện tại. | Hạ ngay `QPD` trên Google Cloud Console về `<= 50%` trần free và điều tra route rò key / thiếu `sessionToken`. |
| **Tỷ lệ mốc nhập `0`-API** (chọn từ điển có sẵn + dán URL / tổng mốc) | `>= 60%` | Tiếp tục mở rộng danh sách mốc công cộng TP.HCM/HN để phục vụ nhiều người hơn trong cùng `300` Autocomplete `QPD`. | Đưa danh sách mốc quận/giao lộ lên vị trí nổi bật hơn ô gõ tìm kiếm để giảm số lần gọi Autocomplete. |
| **Tỷ lệ rớt về `quota_fallback`** (`quota_fallback_triggered / midpoint_searched`) | `< 20%` số phiên | Hệ số `QPD` `150–300/ngày` đủ gánh lưu lượng tự nhiên ở `$0/tháng`. | Kiểm tra bot bypass Turnstile hoặc cân nhắc nâng ngưỡng giới hạn mỗi IP từ `10` xuống `5` lượt/ngày. |
| **Tỷ lệ bấm "Đo ETA chính xác"** (`exact_eta_checked / midpoint_searched`) | `15% – 50%` | Cho thấy người dùng chỉ bấm khi thật sự phân vân qua cầu/kẹt đường, không đốt `Route Matrix`. | Nếu `< 5%`: nút bị chìm hoặc không cần thiết -> cân nhắc đơn giản hoá UI; nếu `> 70%`: dễ chạm trần `300` elements/ngày -> tăng điều kiện nhắc trước khi đo. |
| **Tỷ lệ lỗi kỹ thuật / sập bản đồ trên mobile** | `< 2%` số phiên | An toàn vận hành cho Web/PWA. | Đóng băng thêm tính năng, sửa ngay lỗi tương thích WebView iOS/Android trước khi kéo traffic mới. |
