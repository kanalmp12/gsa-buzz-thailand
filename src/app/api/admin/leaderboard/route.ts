import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { isAuthorizedAdmin } from "@/lib/supabase/admin";
import {
  bulkUpsertLeaderboardOverrides,
  deleteLeaderboardOverride,
  getThreeTierLeaderboards,
  listLeaderboardOverrides,
  resetLeaderboardOverrides,
  updateCampaignWeek,
  upsertLeaderboardOverride,
  type UpsertLeaderboardOverrideInput,
} from "@/lib/leaderboards";
import type {
  LeaderboardOverrideMode,
  LeaderboardOverrideScope,
  LeaderboardOverrideTargetType,
} from "@/types/buzz";

async function resolveAdminAuth(request: Request): Promise<{
  authorized: boolean;
  actorLabel: string;
  supabase: Awaited<ReturnType<typeof createClient>> | null;
}> {
  const headerSecret = request.headers.get("x-admin-secret");
  const authHeader = request.headers.get("authorization");
  const bearerToken = authHeader?.toLowerCase().startsWith("bearer ")
    ? authHeader.slice(7).trim()
    : null;

  let userGsaId: string | null = null;
  let userEmail: string | null = null;
  let supabase: Awaited<ReturnType<typeof createClient>> | null = null;

  try {
    supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) {
      userEmail = user.email ?? null;
      const { data: profile } = await supabase
        .from("users")
        .select("gsa_id")
        .eq("uid", user.id)
        .maybeSingle();
      userGsaId = profile?.gsa_id ?? null;
    }
  } catch {
    // Allow header-secret calls without user cookies
  }

  const authorized = isAuthorizedAdmin({
    headerSecret,
    bearerToken,
    userGsaId,
    userEmail,
  });

  const actorLabel = userGsaId || userEmail || "ADMIN_SECRET";
  return { authorized, actorLabel, supabase };
}

function parseTargetType(raw: unknown): LeaderboardOverrideTargetType {
  return raw === "USER" ? "USER" : "UNIVERSITY";
}

function parseScope(raw: unknown): LeaderboardOverrideScope {
  if (raw === "WEEKLY" || raw === "SEASON") return raw;
  return "BOTH";
}

function parseMode(raw: unknown): LeaderboardOverrideMode {
  return raw === "DELTA" ? "DELTA" : "SET";
}

export async function GET(request: Request) {
  const { authorized, supabase } = await resolveAdminAuth(request);
  if (!authorized) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "Owner authorization required. Sign in with an allowlisted ADMIN_GSA_IDS / ADMIN_EMAILS account or provide x-admin-secret.",
      },
      { status: 403 },
    );
  }

  const overridesRes = await listLeaderboardOverrides();
  const leaderboards = supabase
    ? await getThreeTierLeaderboards(supabase)
    : null;

  return NextResponse.json({
    ok: overridesRes.ok,
    migrationMissing: overridesRes.migrationMissing ?? false,
    error: overridesRes.error,
    overrides: overridesRes.data,
    leaderboards,
  });
}

export async function POST(request: Request) {
  const { authorized, actorLabel, supabase } = await resolveAdminAuth(request);
  if (!authorized) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "Owner authorization required. Sign in with an allowlisted ADMIN_GSA_IDS / ADMIN_EMAILS account or provide x-admin-secret.",
      },
      { status: 403 },
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid JSON body" },
      { status: 400 },
    );
  }

  const action = String(body.action ?? "");

  if (action === "upsert_override") {
    const res = await upsertLeaderboardOverride({
      target_type: parseTargetType(body.target_type),
      target_key: String(body.target_key ?? ""),
      display_label:
        typeof body.display_label === "string" ? body.display_label : undefined,
      scope: parseScope(body.scope),
      mode: parseMode(body.mode),
      points_value: Number(body.points_value ?? 0),
      honey_value:
        body.honey_value === null ||
        body.honey_value === undefined ||
        body.honey_value === ""
          ? null
          : Number(body.honey_value),
      note: typeof body.note === "string" ? body.note : "",
      updated_by: actorLabel,
    });

    if (!res.ok) {
      return NextResponse.json({ ok: false, error: res.error }, { status: 400 });
    }

    revalidatePath("/community");
    revalidatePath("/hub");
    const [overridesRes, leaderboards] = await Promise.all([
      listLeaderboardOverrides(),
      supabase ? getThreeTierLeaderboards(supabase) : Promise.resolve(null),
    ]);
    return NextResponse.json({
      ok: true,
      data: res.data,
      overrides: overridesRes.data,
      leaderboards,
    });
  }

  if (action === "bulk_upsert") {
    const rawItems = Array.isArray(body.items) ? body.items : [];
    const defaultTargetType = parseTargetType(body.target_type);
    const defaultScope = parseScope(body.scope);
    const defaultMode = parseMode(body.mode);
    const defaultNote = typeof body.note === "string" ? body.note : "";

    const items: UpsertLeaderboardOverrideInput[] = rawItems.map(
      (raw: Record<string, unknown>) => ({
        target_type: raw.target_type
          ? parseTargetType(raw.target_type)
          : defaultTargetType,
        target_key: String(raw.target_key ?? ""),
        display_label:
          typeof raw.display_label === "string" ? raw.display_label : undefined,
        scope: raw.scope ? parseScope(raw.scope) : defaultScope,
        mode: raw.mode ? parseMode(raw.mode) : defaultMode,
        points_value: Number(raw.points_value ?? 0),
        honey_value:
          raw.honey_value === null ||
          raw.honey_value === undefined ||
          raw.honey_value === ""
            ? null
            : Number(raw.honey_value),
        note: typeof raw.note === "string" ? raw.note : defaultNote,
        updated_by: actorLabel,
      }),
    );

    const res = await bulkUpsertLeaderboardOverrides(items);
    if (!res.ok) {
      return NextResponse.json({ ok: false, error: res.error }, { status: 400 });
    }

    revalidatePath("/community");
    revalidatePath("/hub");
    const [overridesRes, leaderboards] = await Promise.all([
      listLeaderboardOverrides(),
      supabase ? getThreeTierLeaderboards(supabase) : Promise.resolve(null),
    ]);
    return NextResponse.json({
      ok: true,
      count: res.data?.length ?? 0,
      overrides: overridesRes.data,
      leaderboards,
    });
  }

  if (action === "delete_override") {
    const id = String(body.id ?? "").trim();
    if (!id) {
      return NextResponse.json(
        { ok: false, error: "id is required" },
        { status: 400 },
      );
    }
    const res = await deleteLeaderboardOverride(id);
    if (!res.ok) {
      return NextResponse.json({ ok: false, error: res.error }, { status: 400 });
    }

    revalidatePath("/community");
    revalidatePath("/hub");
    const [overridesRes, leaderboards] = await Promise.all([
      listLeaderboardOverrides(),
      supabase ? getThreeTierLeaderboards(supabase) : Promise.resolve(null),
    ]);
    return NextResponse.json({
      ok: true,
      overrides: overridesRes.data,
      leaderboards,
    });
  }

  if (action === "reset_overrides") {
    const targetType =
      body.target_type === "UNIVERSITY" || body.target_type === "USER"
        ? body.target_type
        : undefined;
    const scope =
      body.scope === "WEEKLY" ||
      body.scope === "SEASON" ||
      body.scope === "BOTH"
        ? body.scope
        : undefined;

    const res = await resetLeaderboardOverrides({
      target_type: targetType,
      scope,
    });
    if (!res.ok) {
      return NextResponse.json({ ok: false, error: res.error }, { status: 400 });
    }

    revalidatePath("/community");
    revalidatePath("/hub");
    const [overridesRes, leaderboards] = await Promise.all([
      listLeaderboardOverrides(),
      supabase ? getThreeTierLeaderboards(supabase) : Promise.resolve(null),
    ]);
    return NextResponse.json({
      ok: true,
      overrides: overridesRes.data,
      leaderboards,
    });
  }

  if (action === "update_campaign_week") {
    const weekNumber = Number(body.week_number ?? 0);
    const res = await updateCampaignWeek(weekNumber);
    if (!res.ok) {
      return NextResponse.json({ ok: false, error: res.error }, { status: 400 });
    }

    revalidatePath("/community");
    revalidatePath("/hub");
    const leaderboards = supabase
      ? await getThreeTierLeaderboards(supabase)
      : null;
    return NextResponse.json({
      ok: true,
      currentCampaignWeek: res.currentCampaignWeek,
      leaderboards,
    });
  }

  return NextResponse.json(
    { ok: false, error: `Unknown action: ${action}` },
    { status: 400 },
  );
}
