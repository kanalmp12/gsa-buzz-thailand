#!/usr/bin/env node
/**
 * Seed / Backfill script for `public.weekly_hall_of_fame` (Weeks 1–6 Champions).
 *
 * Usage:
 *   NEXT_PUBLIC_SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node scripts/seed-hall-of-fame.mjs
 *   node scripts/seed-hall-of-fame.mjs --file ./hall-of-fame-w1-w6.json
 *   node scripts/seed-hall-of-fame.mjs --dry-run
 */
import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

const DEFAULT_W1_W6_TEMPLATE = [
  {
    week_number: 1,
    boss_gsa_id: "",
    boss_nickname: "Week 1 Boss (Edit me)",
    boss_university: "Chulalongkorn University",
    boss_honey_earned: 18,
    top_university: "Chulalongkorn University",
    top_university_buzz_more: 420,
  },
  {
    week_number: 2,
    boss_gsa_id: "",
    boss_nickname: "Week 2 Boss (Edit me)",
    boss_university: "Suranaree University of Technology",
    boss_honey_earned: 22,
    top_university: "Suranaree University of Technology",
    top_university_buzz_more: 510,
  },
  {
    week_number: 3,
    boss_gsa_id: "",
    boss_nickname: "Week 3 Boss (Edit me)",
    boss_university: "King Mongkut's University of Technology Thonburi",
    boss_honey_earned: 25,
    top_university: "King Mongkut's University of Technology Thonburi",
    top_university_buzz_more: 590,
  },
  {
    week_number: 4,
    boss_gsa_id: "",
    boss_nickname: "Week 4 Boss (Edit me)",
    boss_university: "Chiang Mai University",
    boss_honey_earned: 24,
    top_university: "Chiang Mai University",
    top_university_buzz_more: 640,
  },
  {
    week_number: 5,
    boss_gsa_id: "",
    boss_nickname: "Week 5 Boss (Edit me)",
    boss_university: "Kasetsart University",
    boss_honey_earned: 27,
    top_university: "Kasetsart University",
    top_university_buzz_more: 720,
  },
  {
    week_number: 6,
    boss_gsa_id: "",
    boss_nickname: "Week 6 Boss (Edit me)",
    boss_university: "Mahidol University",
    boss_honey_earned: 30,
    top_university: "Mahidol University",
    top_university_buzz_more: 810,
  },
];

async function main() {
  const args = process.argv.slice(2);
  const isDryRun = args.includes("--dry-run");
  const fileFlagIdx = args.indexOf("--file");
  let records = DEFAULT_W1_W6_TEMPLATE;

  if (fileFlagIdx >= 0 && args[fileFlagIdx + 1]) {
    const filePath = path.resolve(args[fileFlagIdx + 1]);
    records = JSON.parse(fs.readFileSync(filePath, "utf8"));
  }

  if (isDryRun) {
    console.log("Dry-run records to upsert into weekly_hall_of_fame:");
    console.table(records);
    return;
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    console.error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY environment variables.",
    );
    process.exit(1);
  }

  const supabase = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  for (const row of records) {
    const cleanGsa = String(row.boss_gsa_id ?? "").trim().toUpperCase();
    let bossUserId = null;

    if (cleanGsa) {
      const { data: userMatch } = await supabase
        .from("users")
        .select("uid")
        .eq("gsa_id", cleanGsa)
        .maybeSingle();
      bossUserId = userMatch?.uid ?? null;
    }

    const { error } = await supabase.from("weekly_hall_of_fame").upsert(
      {
        week_number: Number(row.week_number),
        boss_user_id: bossUserId,
        boss_nickname: String(row.boss_nickname ?? "Champion"),
        boss_gsa_id: cleanGsa || null,
        boss_university: row.boss_university ?? null,
        boss_honey_earned: Number(row.boss_honey_earned ?? 0),
        top_university: String(row.top_university ?? "TBD"),
        top_university_buzz_more: Number(row.top_university_buzz_more ?? 0),
        finalized_at: new Date().toISOString(),
      },
      { onConflict: "week_number" },
    );

    if (error) {
      console.error(`Failed week ${row.week_number}:`, error.message);
      process.exitCode = 1;
    } else {
      console.log(
        `Upserted Week ${row.week_number}: Boss=${row.boss_nickname} (${row.boss_honey_earned} Honey), Uni=${row.top_university} (${row.top_university_buzz_more} Buzz More)`,
      );
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
