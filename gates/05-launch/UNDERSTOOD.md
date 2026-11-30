---
stage: 05-launch
owners: Ops + Marketing + Legal
date: 2026-11-30
---

# UNDERSTOOD — S5 Launch (`midspot`)

<grounding>
- "tìm vùng/điểm gặp mặt công bằng theo thời gian chạy xe máy qua cầu sông"
- "chấm dứt cảnh nhóm bạn cãi nhau 40 tin nhắn trong Zalo"
- "Không bắt đăng nhập hay thu GPS nhóm qua link mời"
- "đo qua endpoint nội bộ cùng origin không cookie"
</grounding>

## Kể lại bằng chữ của nhóm S5 (Ops + Marketing + Legal)

Ở cổng trước khi đưa sản phẩm ra người dùng thật, bộ ba vận hành, tiếp thị và pháp lý khoá chặt hai cam kết cốt lõi của công cụ hẹn hò nhóm tại TP.HCM và Hà Nội: giữ vận hành thuần Google Maps ở mức chi phí bằng không thông qua giới hạn QPD, Turnstile đúng domain thật và phương án rút nhanh khi có sự cố; đồng thời truyền đạt đúng giá trị chốt điểm hẹn công bằng gửi nhóm Zalo/Messenger mà không tạo tài khoản, không đòi quyền GPS và không để lọt bất kỳ dữ liệu định danh cá nhân nào.

## S5 phục vụ mục tiêu đó thế nào

- **Cổng cứng sẵn sàng phát hành (LAUNCH-READINESS — không waive được):** Xác nhận mức dữ liệu `Mức 0` (không định danh người dùng, không lưu lịch sử vào database), kiểm tra danh mục cấu hình deploy Cloudflare Workers (`TURNSTILE_HOSTNAMES`, giới hạn QPD trên Google Cloud Console, đường dẫn `/v1/pulse`), và dựng sẵn quy trình gỡ/ngắt khẩn cấp trong `<= 1` thao tác.
- **Định vị & SEO chia sẻ link (POSITIONING):** Chốt thông điệp gọn bằng tiếng Việt tự nhiên cho nhóm bạn TP.HCM/HN cùng meta preview sạch khi dán link vào Zalo/Messenger.
- **Tách rạch ròi phần đợi Duy quyết trước khi chạy live:** Lệnh deploy Worker ra internet và bật Turnstile trên domain production chỉ thực hiện khi Duy xác nhận trực tiếp.
