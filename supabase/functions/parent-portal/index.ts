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
  if (["create", "revoke", "list_accounts", "list_requests", "approve_request", "reject_request"].includes(String(payload.action))) {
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

    if (payload.action === "list_accounts") {
      const { data, error } = await service.from("parent_access_codes").select("student_id,parent_name,phone,is_active").order("updated_at", { ascending: false });
      if (error) return json({ error: "تعذر تحميل بيانات أولياء الأمور." }, 500, c.headers);
      return json({ accounts: data ?? [] }, 200, c.headers);
    }
    if (payload.action === "list_requests") {
      const { data, error } = await service.from("parent_registration_requests").select("id,parent_name,phone,student_name,student_no,status,created_at").order("created_at", { ascending: false });
      if (error) return json({ error: "تعذر تحميل طلبات أولياء الأمور." }, 500, c.headers);
      return json({ requests: data ?? [] }, 200, c.headers);
    }
    if (payload.action === "approve_request" || payload.action === "reject_request") {
      const requestId = typeof payload.request_id === "string" ? payload.request_id : "";
      if (!/^[0-9a-f-]{36}$/i.test(requestId)) return json({ error: "Invalid request." }, 400, c.headers);
      const { data: request, error: requestError } = await service.from("parent_registration_requests").select("id,parent_name,phone,code_hash,status").eq("id", requestId).eq("status", "pending").maybeSingle();
      if (requestError || !request) return json({ error: "الطلب غير موجود أو تمت معالجته مسبقاً." }, 404, c.headers);
      if (payload.action === "reject_request") {
        const { error } = await service.from("parent_registration_requests").update({ status: "rejected", reviewed_at: new Date().toISOString() }).eq("id", requestId);
        if (error) return json({ error: "تعذر رفض الطلب." }, 500, c.headers);
        return json({ success: true }, 200, c.headers);
      }
      const studentId = typeof payload.student_id === "string" ? payload.student_id : "";
      if (!/^[0-9a-f-]{36}$/i.test(studentId)) return json({ error: "اختاري الطالبة الصحيحة." }, 400, c.headers);
      const { data: student, error: studentError } = await service.from("students").select("id").eq("id", studentId).eq("is_active", true).maybeSingle();
      if (studentError || !student) return json({ error: "الطالبة غير موجودة أو غير نشطة." }, 404, c.headers);
      const { error: accountError } = await service.from("parent_access_codes").upsert({ student_id: studentId, code_hash: request.code_hash, parent_name: request.parent_name, phone: request.phone, is_active: true, updated_at: new Date().toISOString(), last_used_at: null }, { onConflict: "student_id" });
      if (accountError) return json({ error: "تعذر تفعيل حساب وليّ الأمر. طبّقي ترحيل قاعدة البيانات أولاً." }, 500, c.headers);
      const { error: updateError } = await service.from("parent_registration_requests").update({ status: "approved", student_id: studentId, reviewed_at: new Date().toISOString() }).eq("id", requestId);
      if (updateError) return json({ error: "تعذر تحديث حالة الطلب بعد ربط الحساب؛ راجعي الطلب." }, 500, c.headers);
      return json({ success: true }, 200, c.headers);
    }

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
    const codeHash = await hmac("code:" + code.normalize("NFKC"));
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

  if (payload.action === "register") {
    const parentName = typeof payload.parent_name === "string" ? payload.parent_name.trim() : "";
    const phone = typeof payload.phone === "string" ? payload.phone.trim() : "";
    const studentName = typeof payload.student_name === "string" ? payload.student_name.trim() : "";
    const studentNo = typeof payload.student_no === "string" ? payload.student_no.trim() : "";
    const chosenCode = typeof payload.code === "string" ? payload.code : "";
    if (parentName.length < 3 || parentName.length > 120 || phone.length < 7 || phone.length > 30 || studentName.length < 2 || studentName.length > 160 || studentNo.length > 40 || chosenCode.length < 8 || chosenCode.length > 64) return json({ error: "راجعي البيانات؛ الرمز السري يجب أن يكون من 8 إلى 64 حرفًا." }, 400, c.headers);
    const forwarded = req.headers.get("x-real-ip") || req.headers.get("x-forwarded-for") || "unknown";
    const ip = forwarded.split(",")[0].trim().slice(0, 100);
    const ipHash = await hmac("ip:" + ip);
    const { data: allowed, error: limitError } = await service.rpc("consume_parent_access_attempt", { p_key_hash: ipHash });
    if (limitError) return json({ error: "تعذر إرسال الطلب حالياً. حاولي لاحقاً." }, 503, c.headers);
    if (allowed !== true) return json({ error: "تم تجاوز عدد المحاولات. حاولي بعد عشر دقائق." }, 429, c.headers);
    const codeHash = await hmac("code:" + chosenCode.normalize("NFKC"));
    const { data: existing } = await service.from("parent_registration_requests").select("id").eq("code_hash", codeHash).in("status", ["pending", "approved"]).maybeSingle();
    const { data: activeCode } = await service.from("parent_access_codes").select("id").eq("code_hash", codeHash).eq("is_active", true).maybeSingle();
    if (activeCode) return json({ error: "هذا الرمز مستخدم بالفعل. اختاري رمزًا آخر." }, 409, c.headers);
    if (existing) return json({ error: "هذا الرمز مستخدم بالفعل. اختاري رمزًا آخر." }, 409, c.headers);
    const { error } = await service.from("parent_registration_requests").insert({ parent_name: parentName, phone, student_name: studentName, student_no: studentNo || null, code_hash: codeHash, status: "pending" });
    if (error) return json({ error: "تعذر حفظ الطلب. حاولي لاحقًا أو تواصلي مع الإدارة." }, 500, c.headers);
    return json({ success: true }, 200, c.headers);
  }

  // Public code lookup: strict input validation, per-IP throttling, and minimal response.
  if (payload.action !== "lookup" && payload.action !== "acknowledge_summons") return json({ error: "Unknown action." }, 400, c.headers);
  const code = typeof payload.code === "string" ? payload.code.trim() : "";
  if (code.length < 8 || code.length > 64) return json({ error: "الرمز غير صحيح أو غير مفعّل." }, 400, c.headers);

  const forwarded = req.headers.get("x-real-ip") || req.headers.get("x-forwarded-for") || "unknown";
  const ip = forwarded.split(",")[0].trim().slice(0, 100);
  const ipHash = await hmac("ip:" + ip);
  const { data: allowed, error: limitError } = await service.rpc("consume_parent_access_attempt", { p_key_hash: ipHash });
  if (limitError) return json({ error: "تعذر التحقق حالياً. حاولي لاحقاً." }, 503, c.headers);
  if (allowed !== true) return json({ error: "محاولات كثيرة. حاولي بعد عشر دقائق." }, 429, c.headers);

  const codeHash = await hmac("code:" + code.normalize("NFKC"));
  const { data: access, error: accessError } = await service.from("parent_access_codes")
    .select("id,student_id")
    .eq("code_hash", codeHash)
    .eq("is_active", true)
    .maybeSingle();
  if (accessError || !access) return json({ error: "الرمز غير صحيح أو غير مفعّل." }, 401, c.headers);

  if (payload.action === "acknowledge_summons") {
    const summonsId = typeof payload.summons_id === "string" ? payload.summons_id : "";
    if (!/^[0-9a-f-]{36}$/i.test(summonsId)) return json({ error: "طلب غير صحيح." }, 400, c.headers);
    const { data: summonsRow } = await service.from("summons").select("id,student_id,acknowledged_at").eq("id", summonsId).maybeSingle();
    if (!summonsRow || summonsRow.student_id !== access.student_id) return json({ error: "الاستدعاء غير موجود." }, 404, c.headers);
    if (!summonsRow.acknowledged_at) {
      const { error } = await service.from("summons").update({ acknowledged_at: new Date().toISOString() }).eq("id", summonsId);
      if (error) return json({ error: "تعذر تأكيد الاستلام." }, 500, c.headers);
    }
    return json({ success: true }, 200, c.headers);
  }

  const { data: student, error: studentError } = await service.from("students")
    .select("id,full_name,student_no,class_id,is_active")
    .eq("id", access.student_id)
    .eq("is_active", true)
    .maybeSingle();
  if (studentError || !student) return json({ error: "ملف الطالبة غير متاح." }, 404, c.headers);

  const [{ data: classRow }, { data: grades, error: gradesError }, { data: summonsRows, error: summonsError }] = await Promise.all([
    service.from("school_classes").select("name").eq("id", student.class_id).maybeSingle(),
    service.from("grades")
      .select("term,assessment_name,score,max_score,recorded_at,subjects(name)")
      .eq("student_id", student.id)
      .order("recorded_at", { ascending: false }),
    service.from("summons")
      .select("id,call_date,call_time,reason,notes,acknowledged_at,created_at")
      .eq("student_id", student.id)
      .order("created_at", { ascending: false })
      .limit(50),
  ]);
  if (gradesError) return json({ error: "تعذر تحميل الدرجات حالياً." }, 500, c.headers);
  if (summonsError) return json({ error: "تعذر تحميل الاستدعاءات." }, 500, c.headers);

  const [{ data: financeAccount }, { data: financePayments }] = await Promise.all([
    service.from("student_financial_accounts")
      .select("annual_amount,paid_amount")
      .eq("student_id", student.id)
      .maybeSingle(),
    service.from("finance_transactions")
      .select("amount,payment_date,receipt_number,payment_method")
      .eq("student_id", student.id)
      .order("payment_date", { ascending: false }),
  ]);

  const { data: reportsRows } = await service
    .from("teacher_reports")
    .select("title,body,created_at")
    .eq("student_id", student.id)
    .order("created_at", { ascending: false })
    .limit(50);

  const { data: recommendationRows } = await service
    .from("recommendations")
    .select("body,created_at")
    .eq("student_id", student.id)
    .order("created_at", { ascending: false })
    .limit(50);

  await service.from("parent_access_codes").update({ last_used_at: new Date().toISOString() }).eq("id", access.id);

  return json({
    student: {
      full_name: student.full_name,
      student_no: student.student_no,
      class_name: classRow?.name ?? null,
    },
    summons: (summonsRows ?? []).map((s) => ({
      id: s.id,
      call_date: s.call_date,
      call_time: s.call_time,
      reason: s.reason,
      notes: s.notes,
      acknowledged_at: s.acknowledged_at,
    })),
    reports: (reportsRows ?? []).map((r) => ({ title: r.title, body: r.body, created_at: r.created_at })),
    recommendations: (recommendationRows ?? []).map((r) => ({ body: r.body, created_at: r.created_at })),
    finance_payments: (financePayments ?? []).map((p) => ({
      amount: p.amount,
      payment_date: p.payment_date,
      receipt_number: p.receipt_number,
      payment_method: p.payment_method,
    })),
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
