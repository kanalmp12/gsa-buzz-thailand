# 🍯 GSA Buzz — Ecosystem & Tokenomics Specification (`ecosystem.md`)

เอกสารฉบับนี้อธิบายโครงสร้างระบบเศรษฐกิจ กลไกการหมุนเวียนคิว กฎป้องกันการฮั้ว (Anti-Collusion) และสเปกฐานข้อมูลสำหรับ **GSA Buzz (#TeamGoogle Batch 2)** เพื่อให้ทีมพัฒนาและ AI Coding Agents นำไปเขียนโค้ดได้อย่างแม่นยำและสมดุล

---

## 1. ปรัชญาของระบบนิเวศ (Core Ecosystem Philosophy)
1. **ไม่มีใครถูกทิ้งไว้ข้างหลัง (Zero Left Behind):** ทุกคลิปที่ลงในระบบต้องได้รับการซัพพอร์ตเริ่มต้นอย่างน้อย 5 คนแรกเสมอ
2. **ป้องกันแต้มเฟ้อ (Anti-Inflation):** การกดดูและคอมเมนต์ทั่วไปให้ได้เพียง "พลังงานปลดล็อกสิทธิ์" เท่านั้น ไม่สามารถปั๊มขึ้นอันดับบอสได้
3. **คุณค่าเกิดจากผู้รับ (Creator-Verified Merit):** แต้มเกียรติยศจะเกิดขึ้นได้ก็ต่อเมื่อเจ้าของคลิปยืนยันว่าคอมเมนต์นั้นช่วยเหลือได้จริง
4. **หมุนเวียนคน 500 คนข้ามสถาบัน (Cross-University Discovery):** บังคับกลไกสุ่มให้คนต่างมหาวิทยาลัยได้รู้จักและซัพพอร์ตกันจริง

---

## 2. ระบบเศรษฐกิจ 2 สกุลเงิน (Dual-Currency Tokenomics)

| สกุลเงิน | บทบาทหน้าที่ | วิธีการได้รับ (Minting) | เพดานและข้อจำกัด (Cap & Rules) |
| :--- | :--- | :--- | :--- |
| **⚡ Buzz** *(Utility Energy)* | ใช้ปลดล็อกสิทธิ์ลงคลิปประจำสัปดาห์ (กฎ 3-for-1) และปลดล็อก Backlog Vault | ดูคลิปผ่าน Page Visibility API ครบ 25 วินาที + พิมพ์คอมเมนต์ Kudos | • **ไม่จำกัดจำนวนต่อวัน (Unlimited Daily Buzz)** ตั้งแต่ Migration `20261201000003`<br>• ควบคุมคุณภาพด้วยบทลงโทษ **3x Fake Buzz Penalty (`-30 pts`)** |
| **🍯 Honey** *(Prestige Merit)* | ชิงตำแหน่ง **Weekly Boss**, บวกคะแนนรวม (`+10 pts/Honey`), และแลก **Spotlight 15 นาที** | **เจ้าของคลิป** กดมอบให้เมื่อคอมเมนต์ตอบโจทย์จริง | • เสกเองไม่ได้ 100%<br>• ถูกจำกัดงบแจกต่อคลิปและกฎกันฮั้ว 4 ชั้นอย่างเข้มงวด |
| **🔥 Buzz More** *(Unified Score)* | คะแนนกลางสำหรับจัดอันดับ **Live Weekly Boss**, **University Podium**, และ **Season Grand Ranking** | ส่งคลิป (`+15`), ซัพพอร์ตคลิป (`+10` / Retro `+15` / Rescue Bounty `+5`), Honey (`+10/Honey`), และกิจกรรมโบนัสที่มีเพดานสมดุล | • มีระบบ Anti-Runaway Bonus Cap และ University Contribution Curve เพื่อความเป็นธรรมทุกขนาดสถาบัน |

### กติกาปลดล็อกสิทธิ์ลงคลิป (Weekly 3-Ticket + Backlog Vault)
รีเซ็ตทุก **วันจันทร์ 00:00 น. – วันอาทิตย์ 23:59 น. (UTC+7)**:
- **Current Week (3-Ticket Rule):**
  - **Ticket 1:** ปลดล็อกฟรีทันที (`0 Buzz`)
  - **Ticket 2:** ปลดล็อกเมื่อสะสมครบ `3 Buzz` ในสัปดาห์นั้น
  - **Ticket 3:** ปลดล็อกเมื่อสะสมครบ `6 Buzz` ในสัปดาห์นั้น
- **Backlog Vault (คลิปภารกิจสัปดาห์ย้อนหลัง สูงสุด 3 คลิป/สัปดาห์):**
  - **Backlog Ticket 1:** ปลดล็อกฟรีทันที (`0 Buzz`)
  - **Backlog Ticket 2:** ปลดล็อกเมื่อสะสมครบ `2 Buzz` ในสัปดาห์นั้น
  - **Backlog Ticket 3:** ปลดล็อกเมื่อสะสมครบ `4 Buzz` ในสัปดาห์นั้น
  - ผู้ที่ช่วยดันคลิป Backlog (`mission_week < current_campaign_week`) จะได้รับ **1.5x Retro Bonus (`+15 Buzz More`)** แทน `+10` ปกติ

---

## 3. ระบบคลื่นดันฟีด 4 ระดับ (The 4-Wave Feed Progression)
แทนการตัดคลิปออกจากระบบเมื่อครบโควตา ระบบจะแบ่งคลิปออกเป็น 4 ระดับคลื่น เพื่อให้คน 500 คนหมุนเวียนซัพพอร์ตกันได้ตลอดสัปดาห์โดยไม่จำกัดเพดานสูงสุด:

1. **🌊 Wave 1: คลื่นช่วยชีวิต (`0 – 4 Buzzes`) — *Priority สูงสุด***
   - แสดงในโซนภารกิจหลัก 3 คลิปแรกด้านบนเสมอ เพื่ออุ้มคลิปที่เพิ่งลงใหม่ให้ได้รับ 5 คนแรกอย่างรวดเร็ว
2. **⚡ Wave 2: คลื่นติดเครื่อง (`5 – 14 Buzzes`)**
   - คลิปที่ผ่าน 5 คนแรกแล้ว จะไหลลงมาในฟีดซัพพอร์ตต่อเนื่องให้เพื่อนที่ทำภารกิจครบ 3 คลิปแล้วเข้ามาช่วยดันต่อ
3. **🔥 Wave 3: คลื่นไวรัล (`15 – 29 Buzzes`)**
   - คลิปที่เริ่มมี Engagement สูง จะถูกดันเข้าสู่โซนแนะนำประจำวัน
4. **👑 Wave 4: Hall of Buzz (`30+ Buzzes` — Uncapped)**
   - คลิปที่ทะลุ 30 Buzzes จะขึ้นทำเนียบ Trending ของรุ่น โชว์เด่นบนหน้าเว็บจนจบสัปดาห์

---

## 4. กลไกเหล็ก "กันฮั้ว" 4 ชั้น (Anti-Collusion Guardrails)

เพื่อป้องกันกลุ่มเพื่อนสนิทหรือคนในมหาวิทยาลัยเดียวกันนัดกันคอมเมนต์เพื่อปั๊มน้ำผึ้ง (`Honey`) ระบบบังคับใช้กฎ 4 ข้อนี้ในระดับ Backend:

1. **งบแจกน้ำผึ้งจำกัดต่อคลิป (Fixed Budget per Clip — Max 5 Honey/Clip)**
   - เจ้าของคลิป 1 คลิป สามารถกดแจก Honey ให้เพื่อนที่มาคอมเมนต์ได้ **สูงสุดเพียง 3 รางวัลเท่านั้น**:
     - `👑 Best Feedback` (1 รางวัล): **+3 Honey** (สำหรับคอมเมนต์ที่แก้โจทย์ได้ตรงจุดที่สุด)
     - `💡 Helpful Tip` (2 รางวัล): **+1 Honey / รางวัล** (สำหรับคำแนะนำที่เป็นประโยชน์)
2. **กฎห้ามแจกซ้ำหน้าเดิม (1-on-1 Weekly Lock)**
   - `User A` สามารถมอบ Honey ให้ `User B` ได้ **สูงสุด 1 ครั้งต่อสัปดาห์** (หาก B ไปคอมเมนต์ในคลิปที่ 2 หรือ 3 ของ A ในสัปดาห์เดียวกัน ระบบจะปิดปุ่มมอบ Honey สำหรับ B ทันที)
3. **รับน้ำผึ้งได้เฉพาะจากคิวสุ่มเท่านั้น (Queue-Only Eligibility)**
   - การกดเข้าดูคลิปผ่านการค้นหาชื่อในหน้า Directory สามารถส่งกำลังใจได้ตามปกติ **แต่ไม่สามารถรับหรือแจก Honey ได้** สิทธิ์การรับ Honey จะเกิดเฉพาะรายการที่ระบบสุ่มจ่ายผ่าน `Buzz Queue` เท่านั้น
4. **จำกัดสัดส่วนมหาวิทยาลัยเดียวกัน (30% Intra-University Cap)**
   - ระบบสุ่มคิวจะให้ความสำคัญกับเพื่อน **ต่างมหาวิทยาลัย** ก่อนเสมอ
   - ผู้ใช้สามารถรับ Honey จากเพื่อนใน **มหาวิทยาลัยเดียวกัน** ได้ไม่เกิน **30% ของยอด Honey รวมในสัปดาห์นั้น** (ส่วนเกินจากเพื่อนร่วมสถาบันจะถูกเปลี่ยนเป็นคำขอบคุณแทน โดยไม่หักโควตาของเจ้าของคลิป)

---

## 5. ระบบเผาแต้มและชิงตำแหน่งบอส (Burn & Boss Mechanics)

- **การเผาแต้มแลก Spotlight (Token Sink):**
  - ผู้ใช้สามารถกดเผา **`5 Honey`** (หักจาก `honey_spendable`) เพื่อเปิดใช้งาน **🔦 15-Minute Spotlight** ปักหมุดคลิปของตัวเองไว้ตำแหน่งบนสุดของหน้าเว็บเป็นเวลา 15 นาที (จำกัด 1 คิว Spotlight ต่อช่วงเวลา เพื่อไม่ให้ยึดฟีดพร้อมกัน)
- **การคำนวณตำแหน่ง Weekly Boss & University Ranking (Unified Scoring Engine — `src/lib/scoring.ts`):**
  - **คะแนนรายบุคคล (`totalPoints` / `weekly_buzz_more`):**
    - ส่งคลิปภารกิจ: `+15 pts/คลิป`
    - ซัพพอร์ตคลิปสัปดาห์ปัจจุบัน: `+10 pts` (คลิปย้อนหลัง Retro: `+15 pts`)
    - Rescue Bounty (ซัพพอร์ตคลิปที่มี `0–2 Buzz` แรก): โบนัส `+5 pts`
    - ได้รับ Honey จากเจ้าของคลิป: `+10 pts / Honey`
    - โบนัสกิจกรรมเสริม (`user_bonus_points` / `_gsa_meta` เช่น Check-in, Quests, Gacha, Story Share, Reactions): ถูกจำกัดเพดานสมดุล `min(100, max(40, 60% ของคะแนนหลัก))` เพื่อไม่ให้แต้มเฟ้อ
    - ถูกเจ้าของคลิปรายงาน Fake Buzz (`is_flagged_fake = true`): โดนหัก **3x Penalty `-30 pts`**
  - **คะแนนมหาวิทยาลัย (Balanced Campus Score):**
    - คะแนนต่อคนไม่เกิน `150 pts` นับ `100%` ส่วนที่เกิน `150 pts` นับ `35%` เพื่อให้ทีมที่ช่วยกันหลายคนได้เปรียบอย่างสมดุล และสถาบันขนาดเล็กที่มีผู้ร่วมดัน `1–2` คน (`>= 30 pts`) ได้รับ `+20 Solo/Duo Spirit Bonus`
    - **#1 University Priority Buff:** สมาชิกทุกคนของมหาวิทยาลัยอันดับ 1 จะได้สิทธิ์ดันคลิปขึ้นคิวหน้าสุด (ต่อจากคลื่น Bounty)
  - การเผาแต้มแลก Spotlight (`5 Honey` จาก `honey_spendable`) **ไม่ทำให้คะแนนบนตารางอันดับลดลง**
- **3-Tier Leaderboards & Owner Leaderboard Overrides:**
  - ตารางคะแนนแบ่งเป็น 3 ระดับ: **Live Weekly Arena**, **Weekly Hall of Fame** (`public.weekly_hall_of_fame`), และ **Season Grand Ranking**
  - **Owner Overrides (`public.leaderboard_overrides` + `public.campaign_config`):** เจ้าของระบบสามารถอัปเดตคะแนนมหาวิทยาลัยหรือรายบุคคลแบบ `SET` / `DELTA` (แยกขอบเขต `WEEKLY` / `SEASON` / `BOTH`), นำเข้าแบบกลุ่ม (Bulk Paste), เปลี่ยน `current_campaign_week`, และ Finalize/แก้ไข/ลบ Hall of Fame ผ่าน `/api/admin/leaderboard` และ `/api/admin/hall-of-fame` โดยไม่ทำลาย log ดิบของ `clips` / `supports`

---

## 6. Production Schema & Migration Map (`supabase/migrations/`)

> **Instructions for AI Agents:**
> Enforce anti-collusion, 25s watch-time verification, and `Asia/Bangkok` (`UTC+7`) weekly resets via atomic PostgreSQL RPCs and server-side scoring (`src/lib/scoring.ts`).

### A. Production Supabase Tables (Migrations `001` – `20261201000004`)

ระบบใช้ additive migrations ทั้งหมด **10 ไฟล์** ใน `supabase/migrations/`:
- `public.users` (`uid` PK): โปรไฟล์ GSA + `social_links` (รวม `_gsa_meta` fallback), `daily_buzz_count`, `weekly_buzz_earned`, `weekly_honey_earned`, `honey_spendable`, `weekly_buzz_more`, `season_buzz_more`
- `public.clips` (`clip_id` PK): คลิปภารกิจ + `mission_week`, `submitted_week`, `is_retro`, `video_links`, `help_prompt`, `best_feedback_remaining`, `helpful_tip_remaining`, `spotlight_expires_at`
- `public.supports` (`support_id` PK): บันทึกการซัพพอร์ต + `source` (`QUEUE`/`DIRECTORY`), `watch_duration_sec`, `reward_type`, `honey_awarded`, `buzz_more_base`, `buzz_more_bonus`, `is_retro_support`, `is_flagged_fake`
- `public.campaign_config`: เก็บ `current_campaign_week` แบบไดนามิก (ปรับเปลี่ยนได้จาก Owner Panel โดยไม่ต้อง redeploy)
- `public.weekly_hall_of_fame`: เก็บทำเนียบแชมป์รายสัปดาห์ที่ล็อกถาวร
- `public.leaderboard_overrides`: เก็บค่าปรับแต่งคะแนนของเจ้าของ (`target_type`, `target_key`, `scope`, `mode`, `points_value`, `honey_value`, `note`, `updated_by`, `updated_at`)
- `public.user_bonus_points`: ซิงก์แต้มโบนัสข้ามอุปกรณ์ (`add_bonus_points` RPC)
- `public.clip_reactions` & `public.system_feedback`: รีแอ็กชันคลิปและระบบ Bug Bounty Feedback

### B. Backend Validation Rules (Enforced via Atomic PostgreSQL RPCs)

```ts
// 1. กฎการส่ง Buzz (RPC: confirm_buzz — Migration 20261201000003)
async function submitBuzz(senderId: string, missionId: string, payload: BuzzPayload) {
  // Check 1: Page Visibility watch time >= 25s
  if (payload.watchDurationSec < 25) throw new Error("Watch time incomplete");

  // Check 2: Unlimited daily grind (3x fake penalty -30 pts enforces quality)
  // Check 3: Reject self-support and duplicate (clip_id, supporter_uid)
  // Insert support log & credit +10 Buzz More (or +15 for Retro Backlog clip)
}

// 2. กฎการแจก Honey ของเจ้าของคลิป (RPC: award_honey)
async function awardHoney(creatorId: string, supportId: string, tier: 'BEST_FEEDBACK' | 'HELPFUL_TIP') {
  // Guardrail 1: ต้องมาจากหน้า Queue เท่านั้น (ห้ามฮั้วจากหน้า Directory)
  // Guardrail 2: ตรวจสอบโควตารางวัลของคลิปนี้ (1 Best Feedback +3, 2 Helpful Tips +1)
  // Guardrail 3: 1-on-1 Weekly Lock (ห้ามแจกให้คนเดิมซ้ำในสัปดาห์เดียวกัน)
  // Guardrail 4: 30% Intra-University Cap — หากเกินเกณฑ์ ระบบจะแปลงเป็น THANK_YOU (+0 Honey)
  //              และคงโควตารางวัลของเจ้าของคลิปไว้ตามเดิม
}
```
