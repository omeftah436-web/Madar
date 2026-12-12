# قاعدة بيانات مَدار — Supabase

هذا المجلد يحتوي مخطط قاعدة البيانات الأولي لمَدار.

## قبل البدء
- استخدمي مشروع Supabase تجريبياً وبيانات وهمية فقط.
- لا تضعي مفاتيح سرية أو Service Role Key في GitHub أو في ملفات الموقع.
- لا تستخدمي قاعدة البيانات مع بيانات طالبات حقيقية قبل موافقة المدرسة ومراجعة إعدادات الأمان والخصوصية.

## إنشاء القاعدة
1. أنشئي مشروعاً جديداً في Supabase.
2. افتحي SQL Editor.
3. افتحي الملف `schema.sql` من هذا المستودع وانسخي محتواه إلى SQL Editor.
4. شغّلي الاستعلام.
5. افتحي Table Editor وتأكدي من ظهور الجداول: profiles, school_classes, subjects, teachers, students, teacher_class_assignments, parent_student_links, grades, attendance_records, teacher_reports, recommendations, parent_summons.

## ملاحظة مهمة عن الحسابات
قاعدة البيانات تستخدم Supabase Auth وRow Level Security (RLS). لا يكفي إنشاء صف في جدول profiles لمنح تسجيل دخول؛ يجب إنشاء المستخدم في Authentication أولاً ثم ربط معرّفه بملف profile. لا تسمحي للمستخدم بتحديد role بنفسه. إنشاء الحسابات وربطها يجب أن يتم من لوحة الإدارة أو عبر Edge Function آمنة تستخدم Service Role على الخادم فقط.

## الربط مع الموقع
لا تضعي Service Role Key في `index.html` أو `script.js`. يمكن استخدام Project URL وPublishable/anon key في المتصفح بعد تفعيل RLS ومراجعة كل السياسات. قبل نقل بيانات النسخة المحلية، نحتاج إلى طبقة ربط Supabase وتحويل عمليات القراءة والكتابة في الواجهات، ثم اختبار صلاحيات كل نوع حساب.
