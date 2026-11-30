---
stage: 06-iterate
date: 2026-11-30
status: in-progress
owners: PM + Data
---

# READOUT — midspot (S6 Iterate)

> **Quy tắc truy vấn Workers Analytics Engine (`gates/01-spec/TRACKING-PLAN.md`):** Mọi phép đếm trên tập dữ liệu `midspot_pulse` BẮT BUỘC dùng `sum(_sample_interval)`, tuyệt đối CẤM `count()`. Chỉ ghi thêm kỳ báo cáo mới bên dưới, không xoá kỳ cũ.

## 1. Câu truy vấn SQL mẫu (`midspot_pulse` · 14 ngày)

```sql
SELECT
  blob1 AS event_name,
  blob2 AS dim_value,
  sum(_sample_interval) AS total_events,
  sum(double1 * _sample_interval) AS weighted_sum
FROM midspot_pulse
WHERE timestamp >= NOW() - INTERVAL '14' DAY
GROUP BY blob1, blob2
ORDER BY total_events DESC
```

## 2. Bảng đối chiếu `6` chỉ số quyết định (`gates/01-spec/SUCCESS-CRITERIA.md`)

| Chỉ số | Ngưỡng `v1` | Kỳ 2026-11-30 (khởi tạo) | Quyết định kích hoạt khi lệch ngưỡng |
|---|---|---|---|
| **Tỷ lệ hoàn tất chốt kèo** (`(zalo_card_copied + gmaps_dir_opened) / midpoint_searched`) | `>= 40%` | Chưa có số liệu (chờ deploy live) | Kiểm điểm rơi giữa khâu chọn quán (Pro SKU) và WebView Zalo |
| **Hoá đơn GCP hàng tháng** | `= $0.00 / tháng` | `$0.00` (chỉ chạy local preview `?mock=1`) | Hạ `QPD <= 50%` trần free nếu chạm ngưỡng cảnh báo |
| **Tỷ lệ mốc nhập `0`-API** | `>= 60%` | Chưa có số liệu | Bổ sung preset quận/giao lộ và đưa danh sách chọn nhanh lên trước |
| **Tỷ lệ rớt về `quota_fallback`** (`quota_fallback_triggered / midpoint_searched`) | `< 20%` | Chưa có số liệu | Kiểm tra Turnstile hoặc siết `DAILY_IP_SEARCH_LIMIT` |
| **Tỷ lệ bấm "Đo ETA chính xác"** (`exact_eta_checked / midpoint_searched`) | `15% – 50%` | Chưa có số liệu | `< 5%`: tối giản nút; `> 70%`: nhắc rõ giới hạn trước khi đo |
| **Tỷ lệ lỗi kỹ thuật / sập bản đồ mobile** | `< 2%` | Chưa có số liệu | Đóng băng tính năng, ưu tiên sửa tương thích WebView iOS/Android |

## Chưa xác minh được

- Chưa có dữ liệu thực tế từ Workers Analytics Engine `midspot_pulse` vì bản Worker chưa deploy lên Cloudflare Workers live.
