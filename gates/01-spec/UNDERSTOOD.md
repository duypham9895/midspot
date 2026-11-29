---
stage: 01-spec
owners: PM + Data + Legal + Writer
date: 2026-11-29
---

# UNDERSTOOD — S1 Spec (`midspot`)

<grounding>
- "tìm vùng/điểm gặp mặt công bằng theo thời gian chạy xe máy qua cầu sông"
- "chấm dứt cảnh nhóm bạn cãi nhau 40 tin nhắn trong Zalo"
- "Không bắt đăng nhập hay thu GPS nhóm qua link mời"
- "Không đốt tiền Google Maps API cho lưu lượng ẩn danh và không vi phạm ToS"
</grounding>

## Kể lại bằng chữ của nhóm S1 (PM + Data + Legal + Writer)

Midspot là công cụ chạy thẳng trên trình duyệt cho người đứng ra hẹn kèo nhóm tại TP.HCM hoặc Hà Nội. Thay vì bắt từng người mở link rồi cấp quyền định vị GPS, chỉ một người chọn vài mốc khu vực xuất phát, chọn loại địa điểm muốn ngồi, và nhận ngay các lựa chọn hợp lý nhất về thời gian di chuyển bằng xe máy để gửi vào nhóm chat kèm nút mở Google Maps chỉ đường.

Giá trị cốt lõi không nằm ở tính năng trò chuyện hay bình chọn phức tạp bên trong app, mà ở tốc độ ra quyết định công bằng để mọi người đỡ cảm thấy phải chạy quá xa hoặc kẹt qua cầu một mình, đồng thời giữ hệ thống không phụ thuộc tài khoản và không phát sinh hoá đơn API vượt ngưỡng solo dev.

## S1 phục vụ mục tiêu đó thế nào

- **PM (PRD & ACCEPTANCE):** Khoá đúng luồng một-người-nhập-mốc, quy tắc chấm công bằng thời gian di chuyển, bộ chọn loại quán rõ ràng, tiêu chí kiểm thử chấp nhận, và ranh giới kiểu dữ liệu `src/contracts/midspot.ts` bám sát `docs/CODEX-UI-HANDOFF.md` để Codex dựng UI ở S2/S3 không bị gãy khi ghép logic.
- **Data (SUCCESS-CRITERIA & TRACKING-PLAN):** Định nghĩa rõ event ẩn danh tối thiểu (chỉ đo hành vi chốt kèo như thêm mốc, tìm điểm giữa, copy thẻ tóm tắt, bấm mở chỉ đường) để chứng minh mục tiêu hoàn tất phiên mà không gắn danh tính cá nhân.
- **Legal (LEGAL-REVIEW):** Khẳng định bộ 3 mục sàn từ `LEGAL-SCREEN.md` vào đặc tả kỹ thuật: không dùng GPS cá nhân, không trộn dữ liệu Google Places/Routes lên nền bản đồ mở, không cache trái điều khoản, và gắn đúng attribution nguồn bản đồ.
- **Writer:** Chuẩn hoá tiếng Việt ngắn gọn cho nhãn loại quán, thẻ tóm tắt copy gửi Zalo/Messenger và các trạng thái lỗi/hết hạn mức dễ hiểu, không có giọng máy.
