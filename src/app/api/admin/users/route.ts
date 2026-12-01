import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient, isAuthorizedAdmin } from "@/lib/supabase/admin";
import { normalizeGsaId } from "@/lib/buzz";
import { extractGsaUserMeta } from "@/lib/gsa-meta";
import { lookupOfficialGsa } from "@/lib/gsa-roster";
import {
  findUniversityEntry,
  getCanonicalUniversityLabel,
  validateVerifiedUniversity,
} from "@/lib/universities";

export interface AdminAuditUserRow {
  uid: string;
  gsa_id: string | null;
  officialRosterName: string | null;
  isRosterForfeited: boolean;
  email: string;
  nickname: string;
  university: string;
  isVerifiedUniversity: boolean;
  canonicalUniversity: string | null;
  identityMethod: string | null;
  identityVerifiedAt: string | null;
  academicEmailDomain: string | null;
  created_at: string;
}

export interface AdminSecurityTicketRow {
  feedback_id: string;
  user_uid: string;
  gsa_id: string | null;
  nickname: string | null;
  category: string;
  title: string;
  details: string;
  page_context: string | null;
  status: string;
  created_at: string;
}

async function resolveAdminAuth(request: Request): Promise<{
  authorized: boolean;
  actorLabel: string;
}> {
  const headerSecret = request.headers.get("x-admin-secret");
  const authHeader = request.headers.get("authorization");
  const bearerToken = authHeader?.toLowerCase().startsWith("bearer ")
    ? authHeader.slice(7).trim()
    : null;

  let userGsaId: string | null = null;
  let userEmail: string | null = null;

  try {
    const supabase = await createClient();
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
    // Allow header-secret calls
  }

  const authorized = isAuthorizedAdmin({
    headerSecret,
    bearerToken,
    userGsaId,
    userEmail,
  });

  return {
    authorized,
    actorLabel: userGsaId || userEmail || "ADMIN_SECRET",
  };
}

export async function GET(request: Request) {
  const { authorized } = await resolveAdminAuth(request);
  if (!authorized) {
    return NextResponse.json(
      { ok: false, error: "Owner authorization required." },
      { status: 403 },
    );
  }

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "SUPABASE_SERVICE_ROLE_KEY is required on the server to audit accounts and release hijacked IDs.",
      },
      { status: 503 },
    );
  }

  const [usersRes, ticketsRes] = await Promise.all([
    admin
      .from("users")
      .select("uid, email, gsa_id, nickname, university, social_links, created_at")
      .order("created_at", { ascending: false })
      .limit(650),
    admin
      .from("system_feedback")
      .select(
        "feedback_id, user_uid, gsa_id, nickname, category, title, details, page_context, status, created_at",
      )
      .or(
        "page_context.eq.onboarding:gsa-dispute,page_context.eq.university:request-add,title.ilike.%[GSA_DISPUTE%,title.ilike.%[UNI_REQUEST%",
      )
      .order("created_at", { ascending: false })
      .limit(100),
  ]);

  const users: AdminAuditUserRow[] = (
    (usersRes.data ?? []) as Array<Record<string, unknown>>
  ).map((row) => {
    const rawGsa =
      typeof row.gsa_id === "string" && row.gsa_id.trim()
        ? normalizeGsaId(row.gsa_id)
        : null;
    const roster = rawGsa ? lookupOfficialGsa(rawGsa) : null;
    const rawUni = String(row.university ?? "").trim();
    const matchedUni = findUniversityEntry(rawUni);
    const meta = extractGsaUserMeta(row.social_links);

    return {
      uid: String(row.uid ?? ""),
      gsa_id: rawGsa,
      officialRosterName: roster?.fullName ?? null,
      isRosterForfeited: Boolean(roster?.isForfeited),
      email: String(row.email ?? ""),
      nickname: String(row.nickname ?? ""),
      university: rawUni,
      isVerifiedUniversity: Boolean(matchedUni),
      canonicalUniversity: matchedUni
        ? getCanonicalUniversityLabel(matchedUni, "th")
        : null,
      identityMethod: meta.identityMethod ?? null,
      identityVerifiedAt: meta.identityVerifiedAt ?? null,
      academicEmailDomain: meta.academicEmailDomain ?? null,
      created_at: String(row.created_at ?? ""),
    };
  });

  const tickets: AdminSecurityTicketRow[] = (
    (ticketsRes.data ?? []) as Array<Record<string, unknown>>
  ).map((t) => ({
    feedback_id: String(t.feedback_id ?? ""),
    user_uid: String(t.user_uid ?? ""),
    gsa_id: typeof t.gsa_id === "string" ? t.gsa_id : null,
    nickname: typeof t.nickname === "string" ? t.nickname : null,
    category: String(t.category ?? ""),
    title: String(t.title ?? ""),
    details: String(t.details ?? ""),
    page_context: typeof t.page_context === "string" ? t.page_context : null,
    status: String(t.status ?? "PENDING"),
    created_at: String(t.created_at ?? ""),
  }));

  return NextResponse.json({
    ok: true,
    users,
    tickets,
  });
}

export async function POST(request: Request) {
  const { authorized, actorLabel } = await resolveAdminAuth(request);
  if (!authorized) {
    return NextResponse.json(
      { ok: false, error: "Owner authorization required." },
      { status: 403 },
    );
  }

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json(
      { ok: false, error: "SUPABASE_SERVICE_ROLE_KEY is not configured." },
      { status: 503 },
    );
  }

  const body = (await request.json()) as {
    action?: "FIX_UNIVERSITY" | "RELEASE_GSA_ID" | "RESOLVE_TICKET";
    uid?: string;
    university?: string;
    feedback_id?: string;
    admin_note?: string;
  };

  if (body.action === "FIX_UNIVERSITY") {
    const uid = String(body.uid ?? "").trim();
    if (!uid) {
      return NextResponse.json({ ok: false, error: "uid is required" }, { status: 400 });
    }
    const uniCheck = validateVerifiedUniversity(body.university, "th");
    if (!uniCheck.ok) {
      return NextResponse.json({ ok: false, error: uniCheck.error }, { status: 400 });
    }

    const { error } = await admin
      .from("users")
      .update({
        university: uniCheck.canonicalName,
        updated_at: new Date().toISOString(),
      })
      .eq("uid", uid);

    if (error) {
      return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
    }

    revalidatePath("/community");
    revalidatePath("/dex");
    revalidatePath("/hub");
    revalidatePath("/profile");
    return NextResponse.json({
      ok: true,
      canonicalUniversity: uniCheck.canonicalName,
    });
  }

  if (body.action === "RELEASE_GSA_ID") {
    const uid = String(body.uid ?? "").trim();
    if (!uid) {
      return NextResponse.json({ ok: false, error: "uid is required" }, { status: 400 });
    }

    // Release hijacked GSA ID by unbinding `gsa_id` back to NULL so the rightful owner can register immediately.
    const { error } = await admin
      .from("users")
      .update({
        gsa_id: null,
        updated_at: new Date().toISOString(),
      })
      .eq("uid", uid);

    if (error) {
      return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
    }

    revalidatePath("/community");
    revalidatePath("/dex");
    revalidatePath("/hub");
    return NextResponse.json({ ok: true });
  }

  if (body.action === "RESOLVE_TICKET") {
    const feedbackId = String(body.feedback_id ?? "").trim();
    if (!feedbackId) {
      return NextResponse.json(
        { ok: false, error: "feedback_id is required" },
        { status: 400 },
      );
    }

    const { error } = await admin
      .from("system_feedback")
      .update({
        status: "REVIEWED",
        admin_note:
          (body.admin_note ?? "").trim() || `Resolved by ${actorLabel}`,
      })
      .eq("feedback_id", feedbackId);

    if (error) {
      return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ ok: false, error: "Unsupported action" }, { status: 400 });
}
