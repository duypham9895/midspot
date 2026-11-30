---
stage: 06-iterate
owners: PM + Data
date: 2026-11-30
---

# UNDERSTOOD — S6 Iterate (`midspot`)

<grounding>
- "tìm vùng/điểm gặp mặt công bằng theo thời gian chạy xe máy qua cầu sông"
- "chấm dứt cảnh nhóm bạn cãi nhau 40 tin nhắn trong Zalo"
- "Không bắt đăng nhập hay thu GPS nhóm qua link mời"
- "đo qua endpoint nội bộ cùng origin không cookie"
</grounding>

## Kể lại bằng chữ của nhóm S6 (PM + Data)

Sau khi sản phẩm sẵn sàng phục vụ các nhóm bạn TP.HCM và Hà Nội hẹn gặp nhanh trên nền tảng không tài khoản, không định vị GPS cá nhân và giữ mức phí Google Cloud bằng không, vòng lặp cải tiến chỉ dựa trên phản hồi thực tế và số liệu ẩn danh từ `midspot_pulse`. Mọi quyết định nâng cấp hoặc đơn giản hoá đều đối chiếu lại mục tiêu giữ trải nghiệm chọn quán nhanh gọn, cân bằng giữa các bờ sông và an toàn pháp lý `Mức 0`.

## S6 phục vụ mục tiêu đó thế nào

- **Nhật ký phân loại sự cố (`TRIAGE`, ghi nối thêm kèm ngày):** Ghi nhận bug thực địa (WebView Zalo/Messenger trên iOS/Android, lỗi bản đồ, link Google Maps) theo mức độ ưu tiên trước khi mở lại nhánh sửa.
- **Báo cáo số liệu vận hành (`READOUT`, đối chiếu `gates/01-spec/SUCCESS-CRITERIA.md`):** Tổng hợp dữ liệu `midspot_pulse` bằng `sum(_sample_interval)` để quyết định giữ nguyên luồng hay điều chỉnh preset, `QPD` và nút đo ETA.
