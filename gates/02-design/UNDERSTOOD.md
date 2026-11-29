---
stage: 02-design
owners: Design + Writer + PM
date: 2026-11-29
---

# UNDERSTOOD — S2 Design (`midspot`)

<grounding>
- "tìm vùng/điểm gặp mặt công bằng theo thời gian chạy xe máy qua cầu sông"
- "chấm dứt cảnh nhóm bạn cãi nhau 40 tin nhắn trong Zalo"
- "Không bắt đăng nhập hay thu GPS nhóm qua link mời"
- "Không đốt tiền Google Maps API cho lưu lượng ẩn danh và không vi phạm ToS"
</grounding>

## Kể lại bằng chữ của nhóm S2 (Design + Writer)

Khác với website tiếp thị cần màn hình giới thiệu dài dòng, Midspot phải mở thẳng vào bàn làm việc bản đồ để người đứng ra hẹn kèo hoàn tất trong khoảng mười giây: chọn vài khu vực xuất phát quen thuộc tại TP.HCM hoặc Hà Nội, lọc nhanh loại quán hợp gu, nhìn thấy ngay quán nào khiến cả nhóm đỡ phải chạy xa hoặc kẹt cầu một mình, rồi copy gọn một thẻ tóm tắt thả vào nhóm chat.

Toàn bộ giao diện cần giữ vẻ gọn gàng, sáng sủa của một công cụ chỉ đường tin cậy — tuyệt đối không trang trí thừa, không gắn số sao hay giờ mở cửa giả khi chưa có dữ liệu Enterprise, và không bao giờ xin quyền định vị GPS của trình duyệt.

## S2 phục vụ mục tiêu đó thế nào

- **Khóa hướng thẩm mỹ & hệ token (`DESIGN-BRIEF.md`):** Chốt bảng màu Light (Crisp Cartographic) + Dark (Marine Charcoal) đạt chuẩn tương phản kép, hệ chữ đơn `Be Vietnam Pro` kèm `tabular-nums`, và bố cục split-pane Desktop + bottom sheet Mobile.
- **Dựng khung chạy thử `?mock=1` & bàn giao cho Codex (`CODEX-UI-PROMPT.md`):** Chuẩn bị sẵn Vite + React + TypeScript + bộ dữ liệu giả lập đủ 8 trạng thái UI dựa trên `src/contracts/midspot.ts` và `docs/CODEX-UI-HANDOFF.md`, giúp Codex dựng sạch phần trình bày để Gemini kiểm duyệt `LUẬT 13/13b/15` và nối logic Google Maps ngay ở S3.
