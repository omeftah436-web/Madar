import { createClient } from "npm:@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const PARENT_CODE_PEPPER = Deno.env.get("PARENT_CODE_PEPPER")!;

const allowedOrigins = new Set([
  "https://omeftah436-web.github.io",
  "http://localhost:5500",
  "http://127.0.0.1:5500",
]);

function cors(req: Request) {
  const origin = req.headers.get("origin") ?? "";
  const allowed = allowedOrigins.has(origin);
  return {
    allowed,
    headers: {
      "Access-Control-Allow-Origin": allowed ? origin : "null",
      "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Vary": "Origin",
      "Content-Type": "application/json; charset=utf-8",
    },
  };
}

function json(body: unknown, status: number, headers: Record<string, string>) {
  return new Response(JSON.stringify(body), { status, headers });
}

async function hmac(value: string) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(PARENT_CODE_PEPPER),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(value));
  return [...new Uint8Array(signature)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function generateCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(14));
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
}

Deno.serve(async (req) => {
  const c = cors(req);
  if (req.method === "OPTIONS") return new Response("ok", { headers: c.headers });
  if (!c.allowed) return json({ error: "Origin not allowed." }, 403, c.headers);
  if (req.method !== "POST") return json({ error: "Method not allowed." }, 405, c.headers);

  if (!SUPABASE_URL || !SUPABASE_ANON_KEY || !SUPABASE_SERVICE_ROLE_KEY || !PARENT_CODE_PEPPER) {
    return json({ error: "Server configuration is incomplete." }, 500, c.headers);
  }

  let payload: Record<string, unknown>;
  try {
    payload = await req.json();
  } catch {
    return json({ error: "Invalid request." }, 400, c.headers);
  }

  const service = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // Admin-only actions: require a valid Supabase user JWT and the existing is_admin() check.
  if (payload.action === "create" || payload.action === "revoke") {
    const authHeader = req.headers.get("Authorization") ?? "";
    if (!authHeader.startsWith("Bearer ")) return json({ error: "Admin sign-in required." }, 401, c.headers);

    const userClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      global: { headers: { Authorization: authHeader } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: userData, error: userError } = await userClient.auth.getUser();
    if (userError || !userData.user) return json({ error: "Invalid admin session." }, 401, c.headers);
    const { data: isAdmin, error: roleError } = await userClient.rpc("is_admin");
    if (roleError || isAdmin !== true) return json({ error: "Admin access required." }, 403, c.headers);

    const studentId = typeof payload.student_id === "string" ? payload.student_id : "";
    if (!/^[0-9a-f-]{36}$/i.test(studentId)) return json({ error: "Invalid student." }, 400, c.headers);

    if (payload.action === "revoke") {
      const { error } = await service.from("parent_access_codes")
        .update({ is_active: false, updated_at: new Date().toISOString() })
        .eq("student_id", studentId);
      if (error) return json({ error: "Could not revoke this code." }, 500, c.headers);
      return json({ success: true }, 200, c.headers);
    }

    const { data: student, error: studentError } = await service.from("students")
      .select("id").eq("id", studentId).eq("is_active", true).maybeSingle();
    if (studentError || !student) return json({ error: "Active student not found." }, 404, c.headers);

    const code = generateCode();
    const codeHash = await hmac("code:" + code);
    const { error } = await service.from("parent_access_codes").upsert({
      student_id: studentId,
      code_hash: codeHash,
      is_active: true,
      updated_at: new Date().toISOString(),
      last_used_at: null,
    }, { onConflict: "student_id" });
    if (error) return json({ error: "Could not create parent code." }, 500, c.headers);

    // The plaintext code is returned only once to the authenticated admin.
    return json({ success: true, code }, 200, c.headers);
  }

  // Public code lookup: strict input validation, per-IP throttling, and minimal response.
  if (payload.action !== "lookup") return json({ error: "Unknown action." }, 400, c.headers);
  const code = typeof payload.code === "string" ? payload.code.trim().toUpperCase() : "";
  if (!/^[A-HJ-NP-Z2-9]{14}$/.test(code)) return json({ error: "الرمز غير صحيح أو غير مفعّل." }, 400, c.headers);

  const forwarded = req.headers.get("x-real-ip") || req.headers.get("x-forwarded-for") || "unknown";
  const ip = forwarded.split(",")[0].trim().slice(0, 100);
  const ipHash = await hmac("ip:" + ip);
  const { data: allowed, error: limitError } = await service.rpc("consume_parent_access_attempt", { p_key_hash: ipHash });
  if (limitError) return json({ error: "تعذر التحقق حالياً. حاولي لاحقاً." }, 503, c.headers);
  if (allowed !== true) return json({ error: "محاولات كثيرة. حاولي بعد عشر دقائق." }, 429, c.headers);

  const codeHash = await hmac("code:" + code);
  const { data: access, error: accessError } = await service.from("parent_access_codes")
    .select("id,student_id")
    .eq("code_hash", codeHash)
    .eq("is_active", true)
    .maybeSingle();
  if (accessError || !access) return json({ error: "الرمز غير صحيح أو غير مفعّل." }, 401, c.headers);

  const { data: student, error: studentError } = await service.from("students")
    .select("id,full_name,student_no,class_id,is_active")
    .eq("id", access.student_id)
    .eq("is_active", true)
    .maybeSingle();
  if (studentError || !student) return json({ error: "ملف الطالبة غير متاح." }, 404, c.headers);

  const [{ data: classRow }, { data: grades, error: gradesError }, { data: financeAccount }] = await Promise.all([
    service.from("school_classes").select("name").eq("id", student.class_id).maybeSingle(),
    service.from("grades")
      .select("term,assessment_name,score,max_score,recorded_at,subjects(name)")
      .eq("student_id", student.id)
      .order("recorded_at", { ascending: false }),
    service.from("student_financial_accounts")
      .select("annual_amount,paid_amount")
      .eq("student_id", student.id)
      .maybeSingle(),
  ]);
  if (gradesError) return json({ error: "تعذر تحميل الدرجات حالياً." }, 500, c.headers);

  await service.from("parent_access_codes").update({ last_used_at: new Date().toISOString() }).eq("id", access.id);

  return json({
    student: {
      full_name: student.full_name,
      student_no: student.student_no,
      class_name: classRow?.name ?? null,
    },
    grades: (grades ?? []).map((g) => ({
      term: g.term,
      assessment_name: g.assessment_name,
      score: g.score,
      max_score: g.max_score,
      recorded_at: g.recorded_at,
      subject: Array.isArray(g.subjects) ? (g.subjects[0]?.name ?? null) : (g.subjects?.name ?? null),
    })),
    finance: financeAccount ? {
      annual_amount: financeAccount.annual_amount,
      paid_amount: financeAccount.paid_amount,
    } : null,
  }, 200, c.headers);
});
