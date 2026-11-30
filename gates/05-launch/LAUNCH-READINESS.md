---
stage: 05-launch
date: 2026-11-30
status: pass
triage_level: Mức 0
owners: Ops + Marketing + Legal
reviewer: Same vendor, same priors — no external verifier ran.
---

# LAUNCH-READINESS — midspot (S5 Launch)

> **Cổng cứng không waive được (`docs/stages.md`):** Tài liệu này khoá danh mục kiểm tra `Mức 0`, cấu hình vận hành và đường gỡ khẩn cấp trước khi bật bản chạy thật ngoài internet.

## 1. Xác nhận phân loại dữ liệu `Mức 0`

| Hạng mục | Trạng thái kiểm | Bằng chứng |
|---|---|---|
| Tài khoản / Đăng nhập / PII | Không thu thập | Người chủ xị chỉ chọn mốc công cộng hoặc dán link điểm công cộng; `0` form đăng ký |
| Định vị trình duyệt (`navigator.geolocation`) | Cấm tuyệt đối (`0` lượt gọi) | `tests/contract.test.mjs`, `tests/core.test.mjs`, `tests/worker.test.mjs` |
| Cookie & Tracking bên thứ ba | Không có (`document.cookie === ""`) | `gates/04-qa/EVENT-VERIFICATION.md` (`POST /v1/pulse` cùng origin, `0` PII) |
| Cache dữ liệu quán Google trên server | Không lưu (`Cache-Control: no-store`, `0` KV/DB) | `tests/worker.test.mjs` (`AC-13`) |
| Ranh giới Pure Google Maps (`ToS 3.2.3`) | Khoá chặt ở chế độ live | `tests/contract.test.mjs` + Playwright live (`vietmapLeakCalls=[]`) |

## 2. Checklist cấu hình trước khi deploy live (đợi Duy xác nhận)

1. **Khớp domain Cloudflare Turnstile:** Cập nhật biến `TURNSTILE_HOSTNAMES` trong `wrangler.jsonc` trùng khớp với hostname triển khai thực tế (`midspot.<account>.workers.dev`).
2. **Đặt trần cứng `QPD` trên Google Cloud Console:** Khoá mức ngày (`Requests per day`) dưới hạn mức miễn phí (`300` Dynamic Maps, `300` Autocomplete, `150` Places Search Pro, `300` Route Matrix elements). Chạy `10` lượt thử đầu tiên và đối chiếu báo cáo Billing SKU để xác nhận dừng ở bậc Pro / Essentials (`gates/01-spec/LEGAL-REVIEW.md`).
3. **Kiểm dashboard `midspot_pulse` (Workers Analytics Engine):** Dùng đúng công thức `sum(_sample_interval)` (không dùng `count()`) và theo dõi `6` chỉ số quyết định trong `gates/01-spec/SUCCESS-CRITERIA.md`.

## 3. Đường gỡ & Ngắt khẩn cấp (`<= 5` phút)

| Tình huống | Thao tác xử lý tức thì | Kết quả sau thao tác |
|---|---|---|
| Chạm ngưỡng lưu lượng hoặc nghi rò lưu lượng API | Đặt `QPD = 0` trên Google Cloud Console | Worker nhận `429`, giao diện tự hạ sang chế độ `Maps Embed` miễn phí (`AC-08`) |
| Lỗi phát hành trên bản Worker vừa đẩy | Chạy `wrangler rollback` (hoặc khôi phục phiên bản trước trên Cloudflare Dashboard) | Quay lại bản ổn định trước trong `< 1` phút |
| Sự cố pháp lý hoặc cần tắt dịch vụ hoàn toàn | Chạy `wrangler delete` trên Cloudflare Workers và chuyển repo GitHub về `private`/archive | Gỡ sạch endpoint công khai trong `< 5` phút |

## 4. Việc cần chính Duy quyết và kiểm (`Quy tắc 6`)

- Quyết định thời điểm bật `wrangler deploy` lên Cloudflare Workers và cài trần `QPD` trên Google Cloud Console.
- Tự kiểm nghiệm thực tế bản preview/deploy trên WebView của ứng dụng Zalo và Messenger (iOS và Android) ở TP.HCM đối với tính năng mở `Maps Embed` và `navigator.clipboard`.

## Chưa xác minh được

- Chưa chạy `wrangler deploy` lên Cloudflare Workers thực tế (giữ cục bộ chờ Duy duyệt phát hành).
- Chưa đối chiếu báo cáo Billing SKU thực tế sau `10` request thật trên Google Cloud Console và truy vấn `sum(_sample_interval)` trên Workers Analytics Engine.
- Chưa test thực địa WebView Zalo / Messenger trên thiết bị iOS và Android thật.
