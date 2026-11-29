owner: Duy
freshness: 2026-11-29

# ONE-PAGER — midspot

> Tuyên bố nguồn sự thật duy nhất của sản phẩm **midspot** (đã chốt `Quyết định A`: thuần Google Maps ở mức `$0/tháng`, cập nhật theo S1 ngày 2026-11-29). Mọi stage sau đọc và kể lại từ file này.

## 1. Sản phẩm này là gì, cho ai

Công cụ Web/PWA siêu nhẹ cho người chủ xị tại TP.HCM / Hà Nội nhập `2–10` mốc khu vực xuất phát (từ điển quận/giao lộ có sẵn, dán link Google Maps, hoặc Autocomplete có session token), tìm vùng/điểm gặp mặt công bằng theo thời gian chạy xe máy qua cầu sông, lọc theo loại quán (`cafe`, `nhà hàng`, `bar`, `coworking`, `công viên`, `rạp phim` hoặc từ khoá tuỳ chỉnh) trên nền Google Maps (`Dynamic Maps` có `QPD` cứng hoặc `Maps Embed` miễn phí vô hạn + tuỳ chọn `BYOK`), và mở ngay chỉ đường trên Google Maps.

## 2. Cảm giác muốn tạo ra

Gọn, dứt khoát và công bằng trong `10` giây — chấm dứt cảnh nhóm bạn cãi nhau 40 tin nhắn trong Zalo mà vẫn có một quán "ai đi cũng đỡ ức" kèm link mở Google Maps ngay.

## 3. Ba thứ KHÔNG làm

1. **Không bắt đăng nhập hay thu GPS nhóm qua link mời** — chỉ cần 1 người nhập mốc công cộng để không gãy trên WebView Zalo và không dính rủi ro lưu vị trí cá nhân.
2. **Không đốt tiền Google Maps API cho lưu lượng ẩn danh và không vi phạm ToS** — khóa `FieldMask` ở bậc Pro, đặt trần cứng `QPD` dưới hạn mức miễn phí, tự hạ về `Maps Embed` (`$0`) khi chạm ngưỡng, không vẽ lên bản đồ ngoài Google và không cache chi tiết quán Google vào server.
3. **Không nhồi tính năng mạng xã hội / bình chọn nặng nề** — giữ vai trò công cụ chốt kèo nhanh, xuất thẻ tóm tắt sang Zalo/Messenger để nhóm tự chốt.

## 4. Thành công đo bằng gì

Tỷ lệ phiên hoàn tất từ lúc nhập `>= 2` mốc tới khi bấm **Copy thẻ gửi nhóm** hoặc **Mở Google Maps chỉ đường** (mục tiêu `>= 40%`), giữ hoá đơn Google Cloud ở `$0.00/tháng` và đo qua endpoint nội bộ cùng origin không cookie (`TRACKING-PLAN.md`).
