---
stage: 04-qa
date: 2026-11-30
status: pass
owners: QA + Data
reviewer: Same vendor, same priors — no external verifier ran.
---

# VERIFICATION — midspot (S4 QA)

## 1. Kiểm thử tự động & tĩnh

| Kiểm tra | Phạm vi | Kết quả |
|---|---|---|
| `npm run typecheck` | `src/` + `worker/` (`tsconfig.json`) | PASS (`0` lỗi) |
| `npm test` | `contract`, `core`, `worker`, `adapters`, `appController` | PASS (`31/31` test cases) |
| `npm run build` | `tsc --noEmit && vite build` | PASS |
| `../scripts/vibe-check.sh .` | Pipeline, ONE-PAGER, kể-lại, giấy phép, đường dẫn, HTML | PASS (`0` lỗi chặn) |
| `python3 -I ../scripts/check-anti-ai-ui.py .` | `14` file UI/nội dung | PASS (`0` vi phạm) |

## 2. Ma trận tiêu chí `AC-01..AC-16` (`ACCEPTANCE.md`)

| ID | Nội dung | Kết quả | Bằng chứng kiểm chứng |
|---|---|---|---|
| **AC-01** | Nhập `2..10` mốc `$0` (preset / dán URL) | PASS | `tests/core.test.mjs` (`!3d/!4d`, `@lat,lng`, `?q=`, `INVALID_URL`) |
| **AC-02** | Autocomplete `< 3` ký tự, `400ms` debounce, xoay UUID `sessionToken` | PASS | `tests/adapters.test.mjs` (`mock.timers` tại `400ms`) |
| **AC-03** | Preset `Table A` (`searchNearby`) & `custom` (`searchText`) | PASS | `tests/worker.test.mjs` |
| **AC-04** | Chống rơi giữa sông + phạt cầu `+7` phút | PASS | `tests/core.test.mjs` (`nudgeOutOfRiverChannel`, `distanceToRiverKm >= 0.30`) |
| **AC-05** | Khoá cứng `X-Goog-FieldMask` Pro (`7` field) | PASS | `tests/core.test.mjs` + `tests/worker.test.mjs` (`assertProFieldMask`) |
| **AC-06** | Route Matrix kẹp `<= 5 x 4 = 20`, `DRIVE` + `TRAFFIC_UNAWARE` | PASS | `tests/core.test.mjs` + `tests/worker.test.mjs` + `tests/appController.test.mjs` |
| **AC-07** | Edge Guard Turnstile (action + hostname) & shared `paid:` limit | PASS | `tests/worker.test.mjs` (`403` / `429`, `0` gọi Google) |
| **AC-08** | Fallback `$0 Maps Embed` khi HTTP `429` / `QUOTA_EXCEEDED` | PASS | `tests/worker.test.mjs` + `tests/appController.test.mjs` + Playwright `quota_fallback` |
| **AC-09** | BYOK an toàn | N/A | `N/A — because Quyết định 1/2 (2026-11-30) bỏ hẳn tính năng BYOK` |
| **AC-10** | Link Google Maps `Chỉ đường` & `Xem Google Maps` chính xác | PASS | `tests/contract.test.mjs` + Playwright DOM `Okkio`, `The Workshop Coffee`, `Sori Cafe & More` |
| **AC-11** | Copy thẻ Zalo + ô copy tay dự phòng | PASS | `tests/core.test.mjs` + `tests/appController.test.mjs` + Playwright |
| **AC-12** | UI trung thực (`0` sao giả, `0` nhãn `"Đang mở cửa"`) | PASS | Playwright quét `16` tổ hợp (`hasFakeStars=false`, `hasOpenNow=false`) |
| **AC-13** | Pháp lý ToS & PII (`0` geolocation, `0` KV Place cache, khoá Pure Google Maps live) | PASS | `tests/contract.test.mjs` + `tests/core.test.mjs` + `tests/worker.test.mjs` + Playwright `vietmapLeakCalls=[]` |
| **AC-14** | `7` trạng thái UI & `13` `MIDSPOT_TEST_IDS` chuẩn | PASS | `tests/contract.test.mjs` + Playwright (`13/13` testid, `0` lỗi) |
| **AC-15** | Responsive & A11y (`LUẬT 13/13b`, Light + Dark) | PASS | Playwright `16/16` tổ hợp đạt `0px` tràn ngang, `0` chồng lấn idle & hover |
| **AC-16** | Telemetry `POST /v1/pulse` ẩn danh khi ẩn tab | PASS | `gates/04-qa/EVENT-VERIFICATION.md` + `tests/worker.test.mjs` + Playwright live |

## 3. Kết quả Playwright `8` khung nhìn x `Light/Dark` (`?mock=1&state=success`)

| Khung nhìn | Chế độ | Tràn ngang | Chồng lấn (idle / hover) | Input px | Min target px | Lỗi JS |
|---|---|---|---|---|---|---|
| `320x568` | Light / Dark | `0px` | `0 / 0` | `16px` | `44px` | `0` |
| `362x740` | Light / Dark | `0px` | `0 / 0` | `16px` | `44px` | `0` |
| `390x844` | Light / Dark | `0px` | `0 / 0` | `16px` | `44px` | `0` |
| `667x375` | Light / Dark | `0px` | `0 / 0` | `16px` | `44px` | `0` |
| `768x1024` | Light / Dark | `0px` | `0 / 0` | `16px` | `44px` | `0` |
| `820x1180` | Light / Dark | `0px` | `0 / 0` | `16px` | `44px` | `0` |
| `1024x768` | Light / Dark | `0px` | `0 / 0` | `16px` | `44px` | `0` |
| `1440x900` | Light / Dark | `0px` | `0 / 0` | `16px` | `44px` | `0` |

## Chưa xác minh được

- Chưa deploy Worker lên môi trường Cloudflare Workers thật để đo live Turnstile widget, `MY_RATE_LIMITER`, và bảng cước/QPD thật trên Google Cloud Console.
- Chưa đo thời gian di chuyển xe máy thực địa của `computeRouteMatrix` (`DRIVE` `TRAFFIC_UNAWARE`) qua cầu Sài Gòn / Thủ Thiêm vào giờ cao điểm.
- Chưa test trực tiếp WebView trong ứng dụng Zalo và Messenger trên thiết bị iOS / Android thật tại TP.HCM.
