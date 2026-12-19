import { createClient } from "npm:@supabase/supabase-js@2";

const URL = Deno.env.get("SUPABASE_URL") ?? "";
const ANON = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

const PEPPER = Deno.env.get("AFAQ_STAFF_PEPPER") ?? "afaq-staff-pepper-v1";

function corsHeaders() {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Content-Type": "application/json; charset=utf-8",
  };
}

function reply(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders() });
}

async function hmac(value: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(PEPPER),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(value));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function newToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  return [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function generateCode(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(14));
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
}

function receiptNumber(): string {
  return "AFQ-" + Date.now().toString().slice(-9) + Math.floor(Math.random() * 90 + 10);
}

const uuid = (v: unknown): v is string =>
  typeof v === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);

const str = (v: unknown, max = 300): string => (typeof v === "string" ? v.trim().slice(0, max) : "");

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders() });
  if (req.method !== "POST") return reply({ error: "Method not allowed." }, 405);
  if (!URL || !ANON || !SERVICE) return reply({ error: "Server configuration is incomplete." }, 500);

  let p: Record<string, unknown>;
  try {
    p = await req.json();
  } catch {
    return reply({ error: "Invalid request." }, 400);
  }

  const service = createClient(URL, SERVICE, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  try {
    // --------------------------------------------------------------
    // Sign in with secret code (admin or finance). Issues a random
    // session token whose HMAC is stored server-side for 12 hours.
    // --------------------------------------------------------------
    if (p.action === "login") {
      const role = p.role === "finance" ? "finance" : "admin";
      const code = str(p.code, 80);
      if (!code) return reply({ error: "أدخلي الرمز السري." }, 400);

      const forwarded = req.headers.get("x-real-ip") || req.headers.get("x-forwarded-for") || "unknown";
      const ipHash = await hmac("staff-ip:" + forwarded.split(",")[0].trim().slice(0, 100));
      const { data: allowed, error: rateError } = await service.rpc("consume_staff_attempt", { p_key_hash: ipHash });
      if (rateError || allowed !== true) {
        return reply({ error: "محاولات كثيرة. حاولي بعد عشر دقائق." }, 429);
      }

      const codeHash = await hmac("staff:" + code);
      const { data: row } = await service
        .from("staff_codes")
        .select("id,is_active")
        .eq("role", role)
        .eq("code_hash", codeHash)
        .eq("is_active", true)
        .maybeSingle();
      if (!row) return reply({ error: "الرمز السري غير صحيح." }, 401);

      const token = newToken();
      const { error: tokenError } = await service.from("staff_tokens").insert({
        token_hash: await hmac("token:" + token),
        role,
      });
      if (tokenError) return reply({ error: "تعذر إنشاء الجلسة. حاولي مجدداً." }, 500);
      return reply({ success: true, token, role });
    }

    // --------------------------------------------------------------
    // Every other action requires a valid staff token.
    // --------------------------------------------------------------
    const token = str(p.token, 80);
    if (!token) return reply({ error: "انتهت الجلسة. سجّلي الدخول من جديد." }, 401);
    const tokenHash = await hmac("token:" + token);
    const { data: session } = await service
      .from("staff_tokens")
      .select("id,role,created_at")
      .eq("token_hash", tokenHash)
      .gte("created_at", new Date(Date.now() - 12 * 60 * 60 * 1000).toISOString())
      .maybeSingle();
    if (!session) return reply({ error: "انتهت الجلسة. سجّلي الدخول من جديد." }, 401);
    const role: string = session.role;

    const requireAdmin = () => {
      if (role !== "admin") throw { status: 403, message: "هذا الإجراء متاح للإدارة فقط." };
    };

    // ---------- shared loaders ----------
    if (p.action === "bootstrap") {
      const [classes, subjects, students, teachers, assignments, accounts, transactions, expenses, fees, parents, requests, summonsRows] =
        await Promise.all([
          service.from("school_classes").select("*").order("created_at", { ascending: false }),
          service.from("subjects").select("*").eq("is_active", true).order("name"),
          service.from("students").select("*").eq("is_active", true).order("full_name"),
          service.from("teachers").select("*").order("created_at", { ascending: false }),
          service.from("teacher_class_assignments").select("*"),
          service.from("student_financial_accounts").select("*"),
          service.from("finance_transactions").select("*").order("created_at", { ascending: false }).limit(500),
          service.from("finance_expenses").select("*").order("expense_date", { ascending: false }).limit(500),
          service.from("finance_fee_settings").select("*"),
          service.from("parent_access_codes").select("student_id,parent_name,phone,is_active,last_used_at"),
          service.from("parent_registration_requests").select("*").order("created_at", { ascending: false }).limit(200),
          service.from("summons").select("*, students(full_name)").order("created_at", { ascending: false }).limit(300),
        ]);
      for (const q of [classes, subjects, students, teachers, assignments, accounts, transactions, expenses, fees, parents, requests, summonsRows]) {
        if (q.error) return reply({ error: "تعذر تحميل البيانات: " + q.error.message }, 500);
      }
      return reply({
        classes: classes.data,
        subjects: subjects.data,
        students: students.data,
        teachers: teachers.data,
        assignments: assignments.data,
        finance_accounts: accounts.data,
        finance_transactions: transactions.data,
        finance_expenses: expenses.data,
        finance_fees: fees.data,
        parents: parents.data,
        requests: requests.data,
        summons: (summonsRows.data ?? []).map((s: Record<string, unknown>) => ({ ...s, student_name: (s.students as { full_name: string } | null)?.full_name ?? "" })),
      });
    }

    // ---------- classes ----------
    if (p.action === "save_class") {
      requireAdmin();
      const name = str(p.name, 120), stage = str(p.stage, 120), year = str(p.academic_year, 40);
      if (!name || !stage || !year) return reply({ error: "أكملي بيانات الفصل." }, 400);
      const payload = { name, stage, academic_year: year, is_active: p.is_active !== false };
      if (uuid(p.id)) {
        const { error } = await service.from("school_classes").update(payload).eq("id", p.id);
        if (error) return reply({ error: "تعذر تحديث الفصل: " + error.message }, 500);
      } else {
        const { error } = await service.from("school_classes").insert(payload);
        if (error) return reply({ error: "تعذر إضافة الفصل: " + error.message }, 500);
      }
      return reply({ success: true });
    }

    if (p.action === "toggle_class") {
      requireAdmin();
      if (!uuid(p.id)) return reply({ error: "معرّف غير صحيح." }, 400);
      const { error } = await service.from("school_classes").update({ is_active: p.is_active === true }).eq("id", p.id);
      if (error) return reply({ error: "تعذر تحديث حالة الفصل." }, 500);
      return reply({ success: true });
    }

    // ---------- students ----------
    if (p.action === "save_student") {
      requireAdmin();
      const fullName = str(p.full_name, 180);
      const classId = p.class_id;
      if (!fullName || !uuid(classId)) return reply({ error: "أكملي اسم الطالبة واختياري الفصل." }, 400);
      const payload: Record<string, unknown> = {
        full_name: fullName,
        class_id: classId,
        student_no: str(p.student_no, 80) || null,
        is_active: true,
      };
      if (uuid(p.id)) {
        const { error } = await service.from("students").update(payload).eq("id", p.id);
        if (error) return reply({ error: "تعذر تحديث بيانات الطالبة: " + error.message }, 500);
      } else {
        const { error } = await service.from("students").insert(payload);
        if (error) return reply({ error: "تعذر إضافة الطالبة: " + error.message }, 500);
      }
      return reply({ success: true });
    }

    if (p.action === "toggle_student") {
      requireAdmin();
      if (!uuid(p.id)) return reply({ error: "معرّف غير صحيح." }, 400);
      const { error } = await service.from("students").update({ is_active: p.is_active === true }).eq("id", p.id);
      if (error) return reply({ error: "تعذر تحديث حالة الطالبة." }, 500);
      return reply({ success: true });
    }

    // ---------- teachers / subjects / assignments ----------
    if (p.action === "save_subject") {
      requireAdmin();
      const name = str(p.name, 120);
      if (!name) return reply({ error: "اكتبي اسم المادة." }, 400);
      const { error } = await service.from("subjects").insert({ name });
      if (error) return reply({ error: "تعذر إضافة المادة: " + error.message }, 500);
      return reply({ success: true });
    }

    if (p.action === "save_teacher") {
      requireAdmin();
      const fullName = str(p.full_name, 180), subjectId = p.subject_id, classIds = Array.isArray(p.class_ids) ? p.class_ids.filter(uuid) : [];
      if (!fullName || !uuid(subjectId)) return reply({ error: "أكملي اسم المعلمة واختياري التخصص." }, 400);
      let teacherId = uuid(p.id) ? String(p.id) : "";
      const payload = {
        full_name: fullName,
        employee_no: str(p.employee_no, 80) || null,
        subject_id: subjectId,
        is_active: p.is_active !== false,
      };
      if (teacherId) {
        const { error } = await service.from("teachers").update(payload).eq("id", teacherId);
        if (error) return reply({ error: "تعذر تحديث المعلمة: " + error.message }, 500);
        const { error: delError } = await service.from("teacher_class_assignments").delete().eq("teacher_id", teacherId);
        if (delError) return reply({ error: "تعذر تحديث التكليفات." }, 500);
      } else {
        const { data, error } = await service.from("teachers").insert(payload).select("id").single();
        if (error) return reply({ error: "تعذر إضافة المعلمة: " + error.message }, 500);
        teacherId = data.id;
      }
      if (classIds.length) {
        const rows = classIds.map((class_id: string) => ({ teacher_id: teacherId, class_id, subject_id: subjectId }));
        const { error } = await service.from("teacher_class_assignments").insert(rows);
        if (error) return reply({ error: "تعذر حفظ التكليفات: " + error.message }, 500);
      }
      return reply({ success: true });
    }

    if (p.action === "toggle_teacher") {
      requireAdmin();
      if (!uuid(p.id)) return reply({ error: "معرّف غير صحيح." }, 400);
      const { error } = await service.from("teachers").update({ is_active: p.is_active === true }).eq("id", p.id);
      if (error) return reply({ error: "تعذر تحديث حالة المعلمة." }, 500);
      return reply({ success: true });
    }

    // ---------- teacher codes ----------
    if (p.action === "issue_teacher_code") {
      requireAdmin();
      if (!uuid(p.teacher_id)) return reply({ error: "معرّف غير صحيح." }, 400);
      const { data: t } = await service.from("teachers").select("id,is_active,full_name").eq("id", p.teacher_id).maybeSingle();
      if (!t) return reply({ error: "المعلمة غير موجودة." }, 404);
      if (!t.is_active) return reply({ error: "لا يمكن إصدار رمز لمعلمة موقوفة." }, 409);
      const code = generateCode();
      const { error } = await service.from("teacher_access_codes").upsert({
        teacher_id: t.id,
        code_hash: await hmac("teacher-code:" + code),
        is_active: true,
        updated_at: new Date().toISOString(),
        last_used_at: null,
      }, { onConflict: "teacher_id" });
      if (error) return reply({ error: "تعذر إصدار الرمز: " + error.message }, 500);
      return reply({ success: true, code });
    }

    if (p.action === "revoke_teacher_code") {
      requireAdmin();
      if (!uuid(p.teacher_id)) return reply({ error: "معرّف غير صحيح." }, 400);
      const { error } = await service.from("teacher_access_codes").update({ is_active: false, updated_at: new Date().toISOString() }).eq("teacher_id", p.teacher_id);
      if (error) return reply({ error: "تعذر إلغاء الرمز." }, 500);
      return reply({ success: true });
    }

    // ---------- parent codes ----------
    if (p.action === "create_parent_code") {
      requireAdmin();
      if (!uuid(p.student_id)) return reply({ error: "معرّف غير صحيح." }, 400);
      const code = generateCode();
      const { error } = await service.from("parent_access_codes").upsert({
        student_id: p.student_id,
        code_hash: await hmac("code:" + code),
        is_active: true,
        updated_at: new Date().toISOString(),
        last_used_at: null,
      }, { onConflict: "student_id" });
      if (error) return reply({ error: "تعذر إنشاء الرمز: " + error.message }, 500);
      return reply({ success: true, code });
    }

    if (p.action === "revoke_parent_code") {
      requireAdmin();
      if (!uuid(p.student_id)) return reply({ error: "معرّف غير صحيح." }, 400);
      const { error } = await service.from("parent_access_codes").update({ is_active: false, updated_at: new Date().toISOString() }).eq("student_id", p.student_id);
      if (error) return reply({ error: "تعذر إلغاء الرمز." }, 500);
      return reply({ success: true });
    }

    // ---------- parent registration requests ----------
    if (p.action === "approve_request") {
      requireAdmin();
      if (!uuid(p.request_id) || !uuid(p.student_id)) return reply({ error: "اختاري الطالبة الصحيحة." }, 400);
      const { data: request } = await service
        .from("parent_registration_requests")
        .select("id,parent_name,phone,code_hash,status")
        .eq("id", p.request_id)
        .eq("status", "pending")
        .maybeSingle();
      if (!request) return reply({ error: "الطلب غير موجود أو تمت معالجته مسبقاً." }, 404);
      const { data: student } = await service.from("students").select("id").eq("id", p.student_id).eq("is_active", true).maybeSingle();
      if (!student) return reply({ error: "الطالبة غير موجودة أو غير نشطة." }, 404);
      const { error } = await service.from("parent_access_codes").upsert({
        student_id: p.student_id,
        code_hash: request.code_hash,
        parent_name: request.parent_name,
        phone: request.phone,
        is_active: true,
        updated_at: new Date().toISOString(),
        last_used_at: null,
      }, { onConflict: "student_id" });
      if (error) return reply({ error: "تعذر تفعيل حساب وليّ الأمر: " + error.message }, 500);
      const { error: updateError } = await service
        .from("parent_registration_requests")
        .update({ status: "approved", student_id: p.student_id, reviewed_at: new Date().toISOString() })
        .eq("id", p.request_id);
      if (updateError) return reply({ error: "تعذر تحديث حالة الطلب." }, 500);
      return reply({ success: true });
    }

    if (p.action === "reject_request") {
      requireAdmin();
      if (!uuid(p.request_id)) return reply({ error: "معرّف غير صحيح." }, 400);
      const { error } = await service
        .from("parent_registration_requests")
        .update({ status: "rejected", reviewed_at: new Date().toISOString() })
        .eq("id", p.request_id);
      if (error) return reply({ error: "تعذر رفض الطلب." }, 500);
      return reply({ success: true });
    }

    // ---------- attendance ----------
    if (p.action === "save_attendance") {
      requireAdmin();
      const date = str(p.date, 10);
      const rows = Array.isArray(p.rows) ? p.rows : [];
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !rows.length) return reply({ error: "بيانات الحضور غير مكتملة." }, 400);
      const valid = rows.filter((r: Record<string, unknown>) => uuid(r.student_id) && ["present", "absent", "late", "excused"].includes(String(r.status)));
      if (!valid.length) return reply({ error: "لا توجد سجلات صالحة للحفظ." }, 400);
      const upsertRows = valid.map((r: Record<string, unknown>) => ({
        student_id: r.student_id,
        attendance_date: date,
        status: String(r.status),
        recorded_by: "admin",
      }));
      const { error } = await service.from("attendance_records").upsert(upsertRows, { onConflict: "student_id,attendance_date" });
      if (error) return reply({ error: "تعذر حفظ الحضور: " + error.message }, 500);
      return reply({ success: true });
    }

    if (p.action === "list_attendance") {
      requireAdmin();
      const date = str(p.date, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return reply({ error: "تاريخ غير صحيح." }, 400);
      const { data, error } = await service.from("attendance_records").select("student_id,status").eq("attendance_date", date);
      if (error) return reply({ error: "تعذر تحميل سجل الحضور." }, 500);
      return reply({ records: data ?? [] });
    }

    // ---------- grades ----------
    if (p.action === "save_grade") {
      requireAdmin();
      const studentId = p.student_id, subjectId = p.subject_id;
      const score = Number(p.score), max = Number(p.max_score);
      const term = str(p.term, 80), assessment = str(p.assessment_name, 160);
      if (!uuid(studentId) || !uuid(subjectId) || !term || !assessment || !Number.isFinite(score) || !Number.isFinite(max) || max <= 0 || score < 0 || score > max)
        return reply({ error: "تحققي من بيانات الدرجة." }, 400);
      const { error } = await service.from("grades").insert({
        student_id: studentId,
        teacher_id: uuid(p.teacher_id) ? p.teacher_id : null,
        subject_id: subjectId,
        term, assessment_name: assessment, score, max_score: max,
        notes: str(p.notes, 500) || null,
      });
      if (error) return reply({ error: "تعذر حفظ الدرجة: " + error.message }, 500);
      return reply({ success: true });
    }

    if (p.action === "delete_grade") {
      requireAdmin();
      if (!uuid(p.id)) return reply({ error: "معرّف غير صحيح." }, 400);
      const { error } = await service.from("grades").delete().eq("id", p.id);
      if (error) return reply({ error: "تعذر حذف الدرجة." }, 500);
      return reply({ success: true });
    }

    // ---------- finance ----------
    if (p.action === "set_fee") {
      requireAdmin();
      const amount = Number(p.amount);
      const paid = Number(p.paid_amount);
      if (!uuid(p.student_id) || !Number.isFinite(amount) || amount < 0 || !Number.isFinite(paid) || paid < 0)
        return reply({ error: "قيم غير صحيحة." }, 400);
      if (paid > amount) return reply({ error: "المبلغ المقبوض يتجاوز الرسوم المحددة." }, 400);
      const { error } = await service.from("student_financial_accounts").upsert({
        student_id: p.student_id,
        annual_amount: amount,
        paid_amount: paid,
        notes: str(p.notes, 500) || null,
        updated_at: new Date().toISOString(),
      }, { onConflict: "student_id" });
      if (error) return reply({ error: "تعذر حفظ الحساب المالي: " + error.message }, 500);
      return reply({ success: true });
    }

    if (p.action === "record_payment") {
      const studentId = p.student_id;
      const amount = Number(p.amount);
      const date = str(p.payment_date, 10);
      if (!uuid(studentId) || !Number.isFinite(amount) || amount <= 0 || !/^\d{4}-\d{2}-\d{2}$/.test(date))
        return reply({ error: "تحققي من بيانات الدفعة." }, 400);
      // Both admin and finance roles may record payments.
      const { data: account } = await service.from("student_financial_accounts").select("annual_amount,paid_amount").eq("student_id", studentId).maybeSingle();
      if (!account) return reply({ error: "حدّدي الرسوم السنوية للطالبة أولاً." }, 400);
      if (account.paid_amount + amount > account.annual_amount)
        return reply({ error: "المبلغ يتجاوز المتبقي على الطالبة." }, 400);
      const receipt = receiptNumber();
      const { error: txError } = await service.from("finance_transactions").insert({
        student_id: studentId,
        amount,
        payment_date: date,
        payment_method: str(p.payment_method, 60) || "نقدي",
        receipt_number: receipt,
        notes: str(p.notes, 250) || null,
      });
      if (txError) return reply({ error: "تعذر تسجيل الدفعة: " + txError.message }, 500);
      const { error: accountError } = await service
        .from("student_financial_accounts")
        .update({ paid_amount: account.paid_amount + amount, updated_at: new Date().toISOString() })
        .eq("student_id", studentId);
      if (accountError) return reply({ error: "تعذر تحديث حساب الطالبة: " + accountError.message }, 500);
      return reply({ success: true, receipt_number: receipt });
    }

    if (p.action === "add_expense") {
      requireAdmin();
      const amount = Number(p.amount), date = str(p.expense_date, 10);
      const category = str(p.category, 100), description = str(p.description, 500);
      if (!Number.isFinite(amount) || amount <= 0 || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !category || !description)
        return reply({ error: "أكملي بيانات المصروف." }, 400);
      const { error } = await service.from("finance_expenses").insert({ amount, expense_date: date, category, description });
      if (error) return reply({ error: "تعذر حفظ المصروف: " + error.message }, 500);
      return reply({ success: true });
    }

    if (p.action === "save_fee_settings") {
      requireAdmin();
      const rows = Array.isArray(p.fees) ? p.fees : [];
      const valid = rows.filter((f: Record<string, unknown>) => typeof f.stage_name === "string" && f.stage_name && Number.isFinite(Number(f.annual_fee)));
      if (!valid.length) return reply({ error: "لا توجد قيم صالحة." }, 400);
      const { error } = await service.from("finance_fee_settings").upsert(
        valid.map((f: Record<string, unknown>) => ({ stage_name: String(f.stage_name), annual_fee: Number(f.annual_fee), updated_at: new Date().toISOString() })),
        { onConflict: "stage_name" },
      );
      if (error) return reply({ error: "تعذر حفظ رسوم المراحل: " + error.message }, 500);
      return reply({ success: true });
    }

    // ---------- summons ----------
    if (p.action === "create_summons") {
      requireAdmin();
      const studentId = p.student_id;
      const reason = str(p.reason, 200);
      const date = str(p.call_date, 10);
      if (!uuid(studentId) || !reason || !/^\d{4}-\d{2}-\d{2}$/.test(date))
        return reply({ error: "أكملي بيانات الاستدعاء." }, 400);
      const { error } = await service.from("summons").insert({
        student_id: studentId,
        call_date: date,
        call_time: str(p.call_time, 60) || null,
        reason,
        notes: str(p.notes, 1000) || null,
      });
      if (error) return reply({ error: "تعذر حفظ الاستدعاء: " + error.message }, 500);
      return reply({ success: true });
    }

    if (p.action === "delete_summons") {
      requireAdmin();
      if (!uuid(p.id)) return reply({ error: "معرّف غير صحيح." }, 400);
      const { error } = await service.from("summons").delete().eq("id", p.id);
      if (error) return reply({ error: "تعذر حذف الاستدعاء." }, 500);
      return reply({ success: true });
    }

    return reply({ error: "إجراء غير معروف." }, 400);
  } catch (err) {
    const e = err as { status?: number; message?: string };
    if (e && typeof e.status === "number") return reply({ error: e.message }, e.status);
    return reply({ error: "حدث خطأ غير متوقع في الخادم." }, 500);
  }
});
