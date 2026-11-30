---
stage: 04-qa
owners: QA + Data
date: 2026-11-30
---

# UNDERSTOOD — S4 QA (`midspot`)

<grounding>
- "tìm vùng/điểm gặp mặt công bằng theo thời gian chạy xe máy qua cầu sông"
- "chấm dứt cảnh nhóm bạn cãi nhau 40 tin nhắn trong Zalo"
- "Không bắt đăng nhập hay thu GPS nhóm qua link mời"
- "đo qua endpoint nội bộ cùng origin không cookie"
</grounding>

## Kể lại bằng chữ của nhóm S4 (QA + Data)

Ở bước kiểm chứng trước khi phát hành, đội QA và Data rà soát độc lập toàn bộ phần mềm để chắc chắn ứng dụng thực hiện đúng lời hứa với người dùng TP.HCM và Hà Nội: chỉ cần một người đại diện chọn vài khu vực xuất phát, giao diện trả về gợi ý quán cân bằng nhất cho cả nhóm theo hành trình qua cầu mà không đòi hỏi quyền định vị cá nhân hay tài khoản, đồng thời vẫn duy trì mức phí Google Cloud bằng không thông qua cơ chế khoá trường Pro và chuyển về bản đồ Embed dự phòng khi chạm giới hạn ngày.

## S4 phục vụ mục tiêu đó thế nào

- **Kiểm chứng chức năng & giao diện (`AC-01..AC-16` + đa khung nhìn):** Kiểm chứng từng tiêu chí trong `ACCEPTANCE.md`, chạy Playwright quét đủ `7` bề rộng (`320·362·390·768·820·1024·1440px`) ở cả Light và Dark mode để khoá `0px` tràn ngang, `0` lỗi chồng lấn `LUẬT 13b`, kích thước nút bấm `>= 44px` và liên kết Google Maps chính xác.
- **Kiểm chứng sự kiện & quyền riêng tư (Data):** Xác minh qua tab mạng khi chuyển trạng thái ẩn trang (`visibilitychange -> hidden`) rằng chỉ có tối đa `1` gói `POST /v1/pulse` (`keepalive: true`) gửi đi với dữ liệu đếm vô danh, tuyệt đối sạch toạ độ, địa chỉ, cookie và các đường dẫn tracking bị chặn.
- **Soát mã nguồn phiên độc lập:** Kiểm tra chéo tĩnh và hành vi với phiên mới để xác nhận không rò rỉ Enterprise `FieldMask`, không dùng `navigator.geolocation` hay thư viện bản đồ ngoài Google, và không lưu dữ liệu Places/Routes vào bộ nhớ đệm phía server.
