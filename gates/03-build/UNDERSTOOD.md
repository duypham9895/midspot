---
stage: 03-build
owners: SWE + Data + Legal
date: 2026-11-30
---

# UNDERSTOOD — S3 Build (`midspot`)

<grounding>
- "tìm vùng/điểm gặp mặt công bằng theo thời gian chạy xe máy qua cầu sông"
- "chấm dứt cảnh nhóm bạn cãi nhau 40 tin nhắn trong Zalo"
- "Không bắt đăng nhập hay thu GPS nhóm qua link mời"
- "Không đốt tiền Google Maps API cho lưu lượng ẩn danh và không vi phạm ToS"
</grounding>

## Kể lại bằng chữ của nhóm S3 (SWE + Data + Legal)

Ở bước dựng sản phẩm, đội kỹ thuật biến đặc tả S1 và giao diện Phương án A đã chốt ở S2 thành phần mềm chạy thật mà không phá vỡ cam kết không đăng nhập, không thu vị trí cá nhân và giữ chi phí Google Cloud ở mức không đồng. Người tổ chức buổi hẹn chỉ cần chọn vài điểm công cộng trên bản đồ; phần lõi sẽ tính vùng cân bằng có xét cản trở khi qua sông lớn, gọi Places Pro với danh sách trường bị khoá chặt, đo lộ trình Essentials theo yêu cầu và xuất đoạn tóm tắt gọn cho nhóm chat.

## S3 phục vụ mục tiêu đó thế nào

- **Lát cắt 1 (`src/core/*`):** Cài thuật toán Geometric Median kèm trọng số cầu sông, bộ xếp hạng Minimax và tổng thời gian di chuyển, hàm tạo thẻ Zalo và chuẩn hoá liên kết chỉ đường thông qua `src/contracts/midspot.ts`.
- **Lát cắt 2 (`src/adapters/*` + Edge Worker + `/v1/pulse`):** Dựng Cloudflare Worker proxy kèm Turnstile, giới hạn QPD theo ngày, khóa cứng `PRO_ALLOWED_PLACE_FIELDS`, kẹp Route Matrix tối đa `20` phần tử, chuyển tự động sang Maps Embed khi chạm ngưỡng, và gom sự kiện ẩn danh gửi một lần khi rời tab qua `POST /v1/pulse`.
- **Lát cắt 3 (`src/main.tsx` + `legal/licences.json` + TDD):** Thay toàn bộ mock handler trong `src/main.tsx` bằng lõi và adapter thật mà giữ nguyên thẩm mỹ của `src/ui/*`, cập nhật đầy đủ giấy phép gói mới vào `legal/licences.json`, và khoá mọi ràng buộc ToS/bảo mật bằng unit test tự động.
