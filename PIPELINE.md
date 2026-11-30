---
slug: midspot
pointer: 06-iterate
created: 2026-11-29
---

# PIPELINE — midspot

**Đây là trạng thái DUY NHẤT của app này.** Không có con trỏ toàn cục ở đâu khác.

| # | Stage | Trạng thái | Artifact | Duyệt ngày |
|---|---|---|---|---|
| S0 | Discovery | pass | `gates/00-discovery/PRODUCT-BRIEF.md` · `LEGAL-SCREEN.md` | 2026-11-29 |
| S1 | PRD | pass | `gates/01-spec/PRD.md` · `ACCEPTANCE.md` · `SUCCESS-CRITERIA.md` · `TRACKING-PLAN.md` · `LEGAL-REVIEW.md` | 2026-11-29 |
| S2 | Design | pass | `gates/02-design/` — direction · tokens · mockup · a11y · ui-states · microcopy | 2026-11-30 |
| S3 | Build | pass | `gates/03-build/SLICE-LOG.md` + commit `feat:` + `licences.json` | 2026-11-30 |
| S4 | QA | pass | `gates/04-qa/VERIFICATION.md` · `REVIEW.md` · `EVENT-VERIFICATION.md` | 2026-11-30 |
| S5 | Launch | pass | `gates/05-launch/LAUNCH-READINESS.md` · `POSITIONING.md` · đường gỡ | 2026-11-30 |
| S6 | Iterate | in-progress | `gates/06-iterate/TRIAGE.md` · `READOUT.md` | |

Trạng thái hợp lệ: `pending` · `in-progress` · `pass` · `fail` · `waived` · `N/A — because <lý do>`

**Ba cổng cứng ở S1, không cái nào waive được:** thiếu `SUCCESS-CRITERIA.md`,
`TRACKING-PLAN.md`, hoặc `LEGAL-REVIEW.md` ⇒ S1 không duyệt được.
**S5 `LAUNCH-READINESS` là cổng duy nhất không waive được ở bất kỳ hoàn cảnh nào.**

Bảng định tuyến đầy đủ — phòng ban nào vào, gọi lệnh gì: `../../docs/stages.md`.

## Log — chỉ thêm, không bao giờ sửa hay xoá

| Ngày | Sự kiện | Lý do |
|---|---|---|
| 2026-11-29 | INIT | Khởi tạo repo public duypham9895/midspot từ templates/app |
| 2026-11-29 | DECISION | Duy chốt dùng Codex cho UI/UX web (S2/S3); Gemini soạn prompt chi tiết khi tới S2 và chuẩn bị hợp đồng tiếp quản tại docs/CODEX-UI-HANDOFF.md |
| 2026-11-29 | APPROVE 00-discovery | Duy duyệt S0 Discovery (/vibe-approve midspot 00-discovery), đẩy con trỏ sang 01-spec |
| 2026-11-29 | Quyết định A | Duy chọn Phương án B: thuần Google Maps nhưng $0/tháng (khóa FieldMask Pro, hard QPD dưới trần free, fallback Maps Embed không giới hạn, tuỳ chọn BYOK) |
| 2026-11-29 | APPROVE 01-spec | Duy duyệt S1 Spec (/vibe-approve midspot 01-spec), đẩy con trỏ sang 02-design (Codex phụ trách UI/UX theo docs/CODEX-UI-HANDOFF.md) |
| 2026-11-30 | Cập nhật Quyết định A | Duy chọn Option A (Quyết định 1/2): bỏ hẳn tính năng BYOK khỏi UI, hợp đồng TypeScript và spec S1; khi hết lượt miễn phí chỉ chuyển sang Google Maps Embed ($0) |
| 2026-11-30 | APPROVE 02-design | Duy duyệt S2 Design (/vibe-approve midspot 02-design), đẩy con trỏ sang 03-build (Phương án A + bỏ BYOK) |
| 2026-11-30 | APPROVE 03-build | Duy duyệt S3 Build (/vibe-approve midspot 03-build), đẩy con trỏ sang 04-qa (PR #4 đã gộp vào main, 28/28 unit tests + Playwright smoke pass) |
| 2026-11-30 | APPROVE 04-qa | Duy duyệt S4 QA (/vibe-approve midspot 04-qa), đẩy con trỏ sang 05-launch (PR #6 đã gộp vào main, 31/31 unit tests + 16/16 Playwright + /v1/pulse pass) |
| 2026-11-30 | APPROVE 05-launch | Duy duyệt S5 Launch (/vibe-approve midspot 05-launch), đẩy con trỏ sang 06-iterate (PR #8 đã gộp vào main, Mức 0 LAUNCH-READINESS + POSITIONING pass) |
