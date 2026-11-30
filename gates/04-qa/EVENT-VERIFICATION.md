---
stage: 04-qa
date: 2026-11-30
status: pass
owner: Data
---

# EVENT-VERIFICATION — midspot (S4 QA)

Xác minh thực tế bằng Playwright Chromium trên build `VITE_API_MODE=live` (`http://127.0.0.1:5174/`) và unit test `worker/pulse.ts` theo hợp đồng `gates/01-spec/TRACKING-PLAN.md`.

## 1. Kết quả bắt gói mạng (`AC-16`)

- **Số request khi tab đang hiển thị (`visible`):** `0` request gửi tới `/v1/pulse`.
- **Số request sau `visibilitychange -> hidden`:** `1` request `POST /v1/pulse` (`keepalive: true`, phản hồi `204`).
- **Đường dẫn tracking bị cấm (`/collect`, `/event`, `/track`, `/beacon`, `/metrics`, `/api/event`):** `0` lượt gọi từ client; phía Worker trả cứng `404`.
- **Cookie trình duyệt (`document.cookie`):** rỗng (`""`).

## 2. Payload thực tế đã chụp trên trình duyệt

```json
{
  "events": [
    { "name": "session_started", "props": { "viewport_tier": "lg" } },
    { "name": "origins_ready", "props": { "origin_count": 3, "zero_api_count": 3 } },
    { "name": "midpoint_searched", "props": { "origin_count": 3, "category_id": "cafe", "map_mode": "dynamic" } },
    { "name": "exact_eta_checked", "props": { "matrix_elements": 3, "reduced_from_n": false } },
    { "name": "zalo_card_copied", "props": { "method": "clipboard", "venue_count": 1 } },
    { "name": "gmaps_dir_opened", "props": { "action": "directions", "rank_index": 1 } }
  ]
}
```

- **Kiểm tra vệ sinh PII (`0` rò rỉ):** Không chứa `lat`, `lng`, địa chỉ quán, tên quận hay tham số BYOK cũ.
- **Lọc phía server (`worker/pulse.ts`):** Đã kiểm chứng trả `400` khi JSON `null`, loại bỏ thuộc tính ngoài danh sách cho phép và kiểm tra giá trị enum cho `viewport_tier`, `category_id`, `map_mode`, `method`, `action`, `reason`.

## Chưa xác minh được

- Chưa truy vấn trực tiếp tập dữ liệu `midspot_pulse` trên Cloudflare Workers Analytics Engine bằng `sum(_sample_interval)` trên môi trường live sau `wrangler deploy`.
