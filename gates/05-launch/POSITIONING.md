---
stage: 05-launch
date: 2026-11-30
status: pass
owner: Marketing
reviewer: Same vendor, same priors — no external verifier ran.
---

# POSITIONING — midspot (S5 Launch)

## 1. Định vị cốt lõi

- **Một câu mô tả:** Công cụ web tìm quán ở giữa công bằng cho nhóm `2–10` người tại TP.HCM và Hà Nội, không cần đăng nhập hay chia sẻ GPS, copy thẻ gửi Zalo và mở chỉ đường Google Maps trong một chạm.
- **Nhóm người dùng đầu tiên:** Người chủ xị hẹn cà phê, ăn trưa hoặc làm việc nhóm ở các quận rải đều hai bên sông Sài Gòn / sông Hồng (Q.1, Q.3, Q.7, Bình Thạnh, Thủ Đức, Hoàn Kiếm, Cầu Giấy, Long Biên).

## 2. Ba điểm khác biệt thực tế (đã kiểm ở S4)

1. **Không làm gãy luồng gửi link trong Zalo:** Một người nhập mốc quận/giao lộ hoặc dán link Google Maps — không ai phải đăng nhập hay cấp quyền GPS.
2. **Tránh rơi điểm hẹn xuống sông lớn:** Tính `Geometric Median` kèm phạt vượt cầu và đẩy khỏi lòng sông, ưu tiên quán giảm thời gian đi cho người ở xa nhất (`Minimax`).
3. **Mở thẳng Google Maps để chốt quán:** Nút `Chỉ đường` và `Xem Google Maps` trỏ tới địa điểm thật để cả nhóm xem đánh giá và giờ mở cửa trực tiếp trước khi đi.

## 3. Ba mẫu copy dùng ngay (không sáo ngữ, không emoji)

- **Gửi nhóm Zalo/Messenger khi rủ hẹn:**
  `Tối nay mọi người đi từ mấy quận khác nhau, mình thả mốc vào Midspot cho ra 3 quán ở giữa đỡ phải đo tay từng chỗ. Ai gần đâu cứ check nhanh rồi chốt nhé:`
- **Bài giới thiệu ngắn trên Facebook/Threads:**
  `Mỗi lần hẹn nhóm ở Sài Gòn hay Hà Nội từ Q.7, Thủ Đức tới Tân Bình là mất 20 phút cãi nhau chọn quận. Mình làm gọn công cụ Midspot: chọn 2–10 mốc khu vực hoặc dán link Maps, tính sẵn điểm ở giữa tránh kẹt cầu và xuất luôn thẻ gửi Zalo.`
- **Mô tả ngắn dưới link (`og:description`):**
  `Tìm quán ở giữa cho nhóm 2–10 người tại TP.HCM và Hà Nội, tính cả cảnh qua cầu và mở chỉ đường Google Maps trong một chạm.`

## 4. Thẻ SEO & Open Graph trên `index.html`

| Thẻ | Giá trị đang gắn | Mục đích |
|---|---|---|
| `<title>` | `Midspot — Tìm điểm hẹn công bằng giữa N địa điểm` | Tiêu đề tab và kết quả tìm kiếm |
| `meta[name="description"]` | `Nhập 2–10 mốc quận hoặc dán link Google Maps để tìm quán ở giữa công bằng tại TP.HCM và Hà Nội...` | Tóm tắt hiển thị trên Google Search |
| `og:title` / `og:description` | Tiếng Việt rõ ràng, `og:locale = vi_VN`, `twitter:card = summary` | Hiển thị preview gọn khi dán link vào Zalo/Messenger |
