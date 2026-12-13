import { createClient } from "npm:@supabase/supabase-js@2";

const URL = Deno.env.get("SUPABASE_URL") ?? "";
const ANON = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const PEPPER = Deno.env.get("TEACHER_CODE_PEPPER") ?? "";
const origins = new Set(["https://omeftah436-web.github.io", "http://localhost:5500", "http://127.0.0.1:5500"]);

function cors(req: Request) {
  const origin = req.headers.get("origin") ?? "";
  return { allowed: origins.has(origin), headers: {
    "Access-Control-Allow-Origin": origins.has(origin) ? origin : "null",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS", "Vary": "Origin",
    "Content-Type": "application/json; charset=utf-8",
  }};
}
function reply(body: unknown, status: number, headers: Record<string,string>) {
  return new Response(JSON.stringify(body), { status, headers });
}
async function digest(value: string) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(PEPPER),
    { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const bytes = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(value)));
  return [...bytes].map(x => x.toString(16).padStart(2, "0")).join("");
}
function newCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(14));
  return [...bytes].map(b => alphabet[b % alphabet.length]).join("");
}
const uuid = (v: unknown) => typeof v === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);

Deno.serve(async req => {
  const c = cors(req);
  if (req.method === "OPTIONS") return new Response("ok", { headers: c.headers });
  if (!c.allowed) return reply({ error: "Origin not allowed." }, 403, c.headers);
  if (req.method !== "POST") return reply({ error: "Method not allowed." }, 405, c.headers);
  if (!URL || !ANON || !SERVICE || !PEPPER) return reply({ error: "Server configuration is incomplete." }, 500, c.headers);

  let p: Record<string, unknown>;
  try { p = await req.json(); } catch { return reply({ error: "Invalid request." }, 400, c.headers); }
  const service = createClient(URL, SERVICE, { auth: { persistSession: false, autoRefreshToken: false } });

  if (p.action === "issue" || p.action === "revoke") {
    const auth = req.headers.get("Authorization") ?? "";
    if (!auth.startsWith("Bearer ")) return reply({ error: "Admin sign-in required." }, 401, c.headers);
    const token = auth.slice("Bearer ".length).trim();
    if (!token) return reply({ error: "Admin sign-in required." }, 401, c.headers);
    const { data: u, error: ue } = await service.auth.getUser(token);
    if (ue || !u.user) return reply({ error: "Invalid admin session: " + (ue?.message ?? "user not found") }, 401, c.headers);
    const { data: adminProfile, error: profileError } = await service
      .from("profiles")
      .select("role,is_active")
      .eq("id", u.user.id)
      .maybeSingle();
    if (profileError) return reply({ error: "Could not verify admin profile: " + profileError.message }, 500, c.headers);
    if (!adminProfile || adminProfile.role !== "admin" || adminProfile.is_active !== true)
      return reply({ error: "Admin access required for this signed-in account." }, 403, c.headers);
    if (!uuid(p.teacher_id)) return reply({ error: "Invalid teacher." }, 400, c.headers);
    const teacherId = String(p.teacher_id);
    const { data: t, error: te } = await service.from("teachers")
      .select("id,is_active").eq("id", teacherId).maybeSingle();
    if (te || !t) return reply({ error: "Teacher not found." }, 404, c.headers);
    if (p.action === "revoke") {
      const { error } = await service.from("teacher_access_codes")
        .update({ is_active: false, updated_at: new Date().toISOString() }).eq("teacher_id", teacherId);
      if (error) return reply({ error: "Could not revoke teacher code." }, 500, c.headers);
      return reply({ success: true }, 200, c.headers);
    }
    if (!t.is_active) return reply({ error: "لا يمكن إصدار رمز لمعلمة موقوفة." }, 409, c.headers);
    const code = newCode(), code_hash = await digest("teacher-code:" + code);
    const { error } = await service.from("teacher_access_codes").upsert({
      teacher_id: teacherId, code_hash, is_active: true,
      updated_at: new Date().toISOString(), last_used_at: null,
    }, { onConflict: "teacher_id" });
    if (error) return reply({ error: "Could not issue teacher code." }, 500, c.headers);
    return reply({ success: true, code }, 200, c.headers);
  }

  const action = p.action;
  if (action !== "lookup" && action !== "list_grades" && action !== "save_grade") return reply({ error: "Unknown action." }, 400, c.headers);
  const code = typeof p.code === "string" ? p.code.trim().toUpperCase() : "";
  const name = typeof p.name === "string" ? p.name.trim() : "";
  if (!/^[A-HJ-NP-Z2-9]{14}$/.test(code) || !name || name.length > 180)
    return reply({ error: "الاسم أو الرمز غير صحيح." }, 400, c.headers);

  const forwarded = req.headers.get("x-real-ip") || req.headers.get("x-forwarded-for") || "unknown";
  const ipHash = await digest("teacher-ip:" + forwarded.split(",")[0].trim().slice(0, 100));
  const { data: allowed, error: rateError } = await service.rpc("consume_teacher_access_attempt", { p_ip_hash: ipHash });
  if (rateError) return reply({ error: "تعذر التحقق حالياً. حاولي لاحقاً." }, 503, c.headers);
  if (allowed !== true) return reply({ error: "محاولات كثيرة. حاولي بعد عشر دقائق." }, 429, c.headers);

  const hash = await digest("teacher-code:" + code);
  const { data: access, error: ae } = await service.from("teacher_access_codes")
    .select("teacher_id").eq("code_hash", hash).eq("is_active", true).maybeSingle();
  if (ae || !access) return reply({ error: "الاسم أو الرمز غير صحيح." }, 401, c.headers);
  const { data: teacherRow, error: te } = await service.from("teachers")
    .select("id,full_name,subject_id,is_active").eq("id", access.teacher_id).maybeSingle();
  if (te || !teacherRow || !teacherRow.is_active || teacherRow.full_name.trim() !== name)
    return reply({ error: "الاسم أو الرمز غير صحيح، أو أن الحساب موقوف." }, 401, c.headers);

  const { data: assignments, error: ase } = await service.from("teacher_class_assignments")
    .select("class_id,subject_id").eq("teacher_id", teacherRow.id);
  if (ase) return reply({ error: "تعذر تحميل تكليفات المعلمة." }, 500, c.headers);
  const classIds = [...new Set((assignments ?? []).map(a => a.class_id))];
  if (!classIds.length) return reply({ error: "لم تُسند فصول لهذه المعلمة بعد." }, 403, c.headers);
  const [{ data: students, error: se }, { data: classes, error: cle }, { data: subject, error: sue }] = await Promise.all([
    service.from("students").select("id,full_name,student_no,class_id").eq("is_active", true).in("class_id", classIds).order("full_name"),
    service.from("school_classes").select("id,name").in("id", classIds),
    teacherRow.subject_id ? service.from("subjects").select("id,name").eq("id", teacherRow.subject_id).maybeSingle() : Promise.resolve({ data: null, error: null }),
  ]);
  if (se || cle || sue) return reply({ error: "تعذر تحميل بيانات الفصل." }, 500, c.headers);
  if (action === "lookup") {
    await service.from("teacher_access_codes").update({ last_used_at: new Date().toISOString() }).eq("teacher_id", teacherRow.id);
    const classNames = new Map((classes ?? []).map(x => [x.id, x.name]));
    return reply({ success: true, teacher: { id: teacherRow.id, full_name: teacherRow.full_name, subject_id: teacherRow.subject_id, subject_name: subject?.name ?? "" },
      classes: (classes ?? []), students: (students ?? []).map(s => ({ id: s.id, full_name: s.full_name, student_no: s.student_no, class_id: s.class_id, class_name: classNames.get(s.class_id) ?? "" })) }, 200, c.headers);
  }

  if (action === "list_grades") {
    const assignedSubjects = [...new Set((assignments ?? []).map(a => a.subject_id).filter(Boolean))];
    if (!assignedSubjects.length || !(students ?? []).length) return reply({ success: true, grades: [] }, 200, c.headers);
    const { data: grades, error: gradeError } = await service.from("grades")
      .select("id,student_id,subject_id,term,assessment_name,score,max_score,created_at")
      .eq("teacher_id", teacherRow.id).in("subject_id", assignedSubjects)
      .in("student_id", (students ?? []).map(s => s.id))
      .order("created_at", { ascending: false });
    if (gradeError) return reply({ error: "تعذر تحميل الدرجات." }, 500, c.headers);
    return reply({ success: true, grades: grades ?? [] }, 200, c.headers);
  }

  const studentId = p.student_id;
  const subjectId = p.subject_id;
  const score = Number(p.score), max = Number(p.max_score);
  const term = typeof p.term === "string" ? p.term.trim().slice(0, 80) : "";
  const assessment = typeof p.assessment_name === "string" ? p.assessment_name.trim().slice(0, 160) : "";
  if (!uuid(studentId) || !uuid(subjectId) || !term || !assessment || !Number.isFinite(score) || !Number.isFinite(max) || max <= 0 || score < 0 || score > max)
    return reply({ error: "تحققي من بيانات الدرجة." }, 400, c.headers);
  const assigned = (assignments ?? []).some(a => a.class_id === (students ?? []).find(s => s.id === studentId)?.class_id && a.subject_id === subjectId);
  if (!assigned) return reply({ error: "هذه الطالبة أو المادة ليست ضمن تكليفاتك." }, 403, c.headers);
  const { error: ge } = await service.from("grades").insert({
    student_id: studentId, teacher_id: teacherRow.id, subject_id: subjectId,
    term, assessment_name: assessment, score, max_score: max, recorded_at: new Date().toISOString(),
  });
  if (ge) return reply({ error: "تعذر حفظ الدرجة." }, 500, c.headers);
  return reply({ success: true }, 200, c.headers);
});
