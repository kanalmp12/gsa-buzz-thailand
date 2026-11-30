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
| **⚡ Buzz** *(Utility Energy)* | ใช้ปลดล็อกสิทธิ์ลงคลิปประจำสัปดาห์ (กฎ 3-for-1) | ดูคลิปผ่าน Page Visibility API ครบ 25 วินาที + พิมพ์คอมเมนต์ | • จำกัดสูงสุด **6 Buzz / วัน**<br>• **ไม่นับ** รวมในตารางอันดับบอส |
| **🍯 Honey** *(Prestige Merit)* | ชิงตำแหน่ง **Weekly Boss**, บวกคะแนนมหาวิทยาลัย, และแลก **Spotlight 15 นาที** | **เจ้าของคลิป** กดมอบให้เมื่อคอมเมนต์ตอบโจทย์จริง | • เสกเองไม่ได้ 100%<br>• ถูกจำกัดงบแจกต่อคลิปและกฎกันฮั้วอย่างเข้มงวด |

### กติกาปลดล็อกสิทธิ์ลงคลิป (Weekly 3-Ticket System)
รีเซ็ตทุก **วันจันทร์ 00:00 น. – วันอาทิตย์ 23:59 น. (UTC+7)**:
- **Ticket 1:** ปลดล็อกฟรีทันทีเมื่อเข้าสู่ระบบในสัปดาห์นั้น (`0 Buzz`)
- **Ticket 2:** ปลดล็อกเมื่อสะสมครบ `3 Buzz` ในสัปดาห์นั้น
- **Ticket 3:** ปลดล็อกเมื่อสะสมครบ `6 Buzz` ในสัปดาห์นั้น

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
- **การคำนวณตำแหน่ง Weekly Boss & University Ranking:**
  - คำนวณจาก **`weekly_honey_earned`** (ยอดน้ำผึ้งที่ได้รับทั้งหมดในสัปดาห์นั้น *ก่อน* หักไปแลก Spotlight)
  - การเผาแต้มแลก Spotlight **ไม่ทำให้คะแนนบนตารางอันดับลดลง** ทำให้คนขยันกล้าใช้แต้มโดยไม่ต้องกลัวอันดับตก

---

## 6. AI Coding Agent Implementation Specs

> **Instructions for AI Agents (Cursor, Replit Agent, Copilot, Windsurf):**  
> Implement the database schema and validation logic below strictly to enforce anti-collusion, daily caps, and weekly resets (`Asia/Bangkok` / `UTC+7`).

### A. Conceptual PostgreSQL Schema & Production Mapping

ในโค้ดเบส Supabase จริง (`supabase/migrations/20261130000004_ecosystem_tokenomics.sql`) ระบบต่อยอดตารางเดิมแบบ additive migration เพื่อรักษาข้อมูลจริง, RLS และ Multi-link clips:
- `users` (`uid` PK) → เพิ่ม `daily_buzz_count`, `last_buzz_date`, `weekly_buzz_earned`, `weekly_buzz_week_id`, `weekly_honey_earned`, `weekly_honey_week_id`, `honey_spendable`
- `missions` → แมปเข้ากับ `public.clips` (`clip_id` PK) โดยเพิ่ม `help_prompt`, `best_feedback_remaining`, `helpful_tip_remaining`, `spotlight_expires_at`
- `buzz_logs` → แมปเข้ากับ `public.supports` (`support_id` PK) โดยเพิ่ม `source`, `watch_duration_sec`, `reward_type`, `honey_awarded`, `is_flagged_fake`, `flagged_at`, `rewarded_at`, `supporter_university`

```sql
-- 1. ตารางผู้ใช้งานและกระเป๋าเงิน (Users & Wallets)
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  email VARCHAR(255) UNIQUE NOT NULL,
  gsa_id VARCHAR(20) UNIQUE NOT NULL, -- e.g., GSATHB2134
  nickname VARCHAR(100) NOT NULL,
  university VARCHAR(150) NOT NULL,
  
  -- Token Balances
  daily_buzz_count INT DEFAULT 0, -- รีเซ็ตทุกวัน 00:00 น. (Max 6/day)
  weekly_buzz_earned INT DEFAULT 0, -- รีเซ็ตทุกวันจันทร์ (ใช้ปลดล็อก Ticket 2 & 3)
  weekly_honey_earned INT DEFAULT 0, -- รีเซ็ตทุกวันจันทร์ (ใช้นับอันดับ Boss & University)
  honey_spendable INT DEFAULT 0, -- ยอดคงเหลือสำหรับกดแลก Spotlight
  last_buzz_date DATE DEFAULT CURRENT_DATE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 2. ตารางภารกิจคลิป (Missions -> public.clips)
CREATE TABLE missions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  week_identifier VARCHAR(20) NOT NULL, -- Format: 'YYYY-Www' (e.g., '2026-W49')
  video_url TEXT NOT NULL,
  platform VARCHAR(50) NOT NULL, -- 'TikTok', 'Reels', 'Shorts'
  help_prompt VARCHAR(150) NOT NULL, -- โจทย์ที่ขอให้เพื่อนช่วยดู เช่น 'เช็ก 3 วิแรก'
  
  -- Wave & Reward Tracking
  buzz_count INT DEFAULT 0, -- กำหนด Wave อัตโนมัติ (0-4: W1, 5-14: W2, 15-29: W3, 30+: W4)
  best_feedback_remaining INT DEFAULT 1, -- โควตาแจก +3 Honey (Max 1)
  helpful_tip_remaining INT DEFAULT 2, -- โควตาแจก +1 Honey (Max 2)
  spotlight_expires_at TIMESTAMP WITH TIME ZONE, -- เวลาหมดอายุ Spotlight 15 นาที
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 3. ตารางบันทึกการซัพพอร์ตและการแจกน้ำผึ้ง (Buzz & Honey Logs -> public.supports)
CREATE TABLE buzz_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  week_identifier VARCHAR(20) NOT NULL,
  sender_id UUID REFERENCES users(id) ON DELETE CASCADE,
  receiver_id UUID REFERENCES users(id) ON DELETE CASCADE,
  mission_id UUID REFERENCES missions(id) ON DELETE CASCADE,
  
  source VARCHAR(20) NOT NULL, -- 'QUEUE' หรือ 'DIRECTORY' (รับ Honey ได้เฉพาะ 'QUEUE')
  comment_mirror TEXT NOT NULL, -- ข้อความที่คอมเมนต์จริงในแอปปลายทาง
  watch_duration_sec INT NOT NULL, -- ต้อง >= 25 วินาที (ตรวจผ่าน Page Visibility API)
  
  -- Honey Reward Status
  reward_type VARCHAR(20) DEFAULT 'NONE', -- 'NONE', 'BEST_FEEDBACK' (+3), 'HELPFUL_TIP' (+1), 'THANK_YOU' (+0)
  honey_awarded INT DEFAULT 0,
  is_flagged_fake BOOLEAN DEFAULT FALSE, -- เจ้าของคลิปกดรายงานว่าไม่พบคอมเมนต์จริง
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  
  UNIQUE(sender_id, mission_id) -- ห้ามส่ง Buzz ซ้ำคลิปเดิม
);
```

### B. Backend Validation Rules (Enforced via Atomic PostgreSQL RPCs)

```ts
// 1. กฎการส่ง Buzz (RPC: confirm_buzz)
async function submitBuzz(senderId: string, missionId: string, payload: BuzzPayload) {
  // Check 1: Page Visibility watch time >= 25s
  if (payload.watchDurationSec < 25) throw new Error("Watch time incomplete");

  // Check 2: Daily Buzz Cap (สูงสุด 6 Buzz ต่อวัน ตามวัน Asia/Bangkok)
  const sender = await getUserWithResetCheck(senderId);
  if (sender.daily_buzz_count >= 6) {
    throw new Error("Daily Buzz cap (6/day) reached. Come back tomorrow!");
  }

  // Insert support log & increment clip.buzz_count + sender.weekly_buzz_earned + sender.daily_buzz_count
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
