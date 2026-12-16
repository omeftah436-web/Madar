/* Afaq — Supabase Auth bootstrap. Student records remain local until CRUD migration is completed. */
const SUPABASE_URL='https://npawtifjxnpxosejwmws.supabase.co';
const SUPABASE_PUBLISHABLE_KEY='sb_publishable_QrF_WWIj3ZXk6v31gQkKFA_vcgQ_uAL';
const supabaseClient=window.supabase?.createClient(SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY);

const KEY='madar_demo_v1';
const seedTeachers=[
{id:'t1',name:'فوزية عريبي',subject:'الدراسات اللغوية والدراسات الأدبية',code:'1001',classes:'الثالث العلمي'},
{id:'t2',name:'هاجر النسر',subject:'رياضيات',code:'1002',classes:'الثالث العلمي'},
{id:'t3',name:'حنين الأحرش',subject:'تقنية معلومات',code:'1003',classes:'الثالث العلمي'},
{id:'t4',name:'وصال الأحرش',subject:'إنجليزي',code:'1004',classes:'الثالث العلمي'},
{id:'t5',name:'أمينة الزويك',subject:'الفيزياء والميكانيكا',code:'1005',classes:'الثالث العلمي'},
{id:'t6',name:'خديجة الوافي',subject:'القرآن الكريم',code:'1006',classes:'الثالث العلمي'},
{id:'t7',name:'نسرين كوديخة',subject:'التربية الإسلامية',code:'1007',classes:'الثالث العلمي'},
{id:'t8',name:'ليلى الحنيش',subject:'كيمياء',code:'1008',classes:'الثالث العلمي'},
{id:'t9',name:'نعيمة بالقائد',subject:'كيمياء',code:'1009',classes:'الثالث العلمي'},
{id:'t10',name:'ليلى المهلهل',subject:'إحصاء',code:'1010',classes:'الثالث العلمي'}];
const fresh=()=>({students:[],teachers:[],attendance:{},grades:[],reports:[],recommendations:[],summons:[]});
function load(){try{const x=JSON.parse(localStorage.getItem(KEY));return x?{...fresh(),...x}:fresh()}catch(e){return fresh()}}
let db=load(),role='',teacher=null,parent=null,classesCache=[];
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=p=>p+'_'+Date.now().toString(36)+'_'+Math.random().toString(36).slice(2,6);
const today=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
function save(){try{localStorage.setItem(KEY,JSON.stringify(db));$('saveState').textContent='✓ محفوظ على هذا الجهاز';return true}catch(e){toast('تعذر الحفظ المحلي؛ مساحة المتصفح قد تكون ممتلئة.');return false}}
let toastTimer;
function toast(s){$('toast').textContent=s;$('toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('show'),2400)}
function show(id){document.querySelectorAll('main').forEach(x=>x.classList.add('hidden'));$(id).classList.remove('hidden');window.scrollTo(0,0)}
function home(){logout(false);show('home')}
function login(r){role=r;const names={admin:'دخول الإدارة',teacher:'دخول المعلمة',parent:'بوابة ولي الأمر'};$('loginTitle').textContent=names[r];$('loginError').textContent='';let fields='';if(r==='admin')fields='<div class="field"><label>البريد الإلكتروني</label><input name="email" type="email" autocomplete="username" required></div><div class="field"><label>كلمة المرور</label><input name="password" type="password" autocomplete="current-password" required></div>';if(r==='teacher')fields='<div class="field"><label>اسم المعلمة</label><input name="name" required></div><div class="field"><label>رمز المعلمة</label><input name="code" type="password" required></div>';if(r==='parent')fields='<div class="field"><label>الرمز السري لولي الأمر</label><input name="code" required autocomplete="current-password"></div>';$('loginForm').innerHTML=fields+'<button class="btn primary" type="submit">تسجيل الدخول</button>'+(r==='parent'?'<button class="btn soft" type="button" onclick="parentRegisterForm()">إنشاء حساب ولي أمر جديد</button>':'');show('login')}
$('loginForm').addEventListener('submit',async e=>{e.preventDefault();const f=new FormData(e.currentTarget);if(role==='admin'){if(!supabaseClient){$('loginError').textContent='تعذر تحميل خدمة تسجيل الدخول؛ حدّثي الصفحة وحاولي مجدداً.';return}const submit=e.currentTarget.querySelector('button[type="submit"]');if(submit){submit.disabled=true;submit.textContent='جارٍ التحقق...'}try{const {data,error}=await supabaseClient.auth.signInWithPassword({email:String(f.get('email')).trim(),password:String(f.get('password'))});if(error)throw error;const {data:adminOk,error:roleError}=await supabaseClient.rpc('is_admin');if(roleError||adminOk!==true){await supabaseClient.auth.signOut();throw new Error('تم تسجيل الدخول، لكن الحساب غير معتمد كحساب إدارة في قاعدة البيانات.')}show('admin');adminView('overview');toast('تم التحقق من حساب الإدارة؛ تُحمّل مؤشرات لوحة المتابعة من قاعدة البيانات.')}catch(err){$('loginError').textContent=err.message||'تعذر تسجيل الدخول؛ تحققي من البريد وكلمة المرور.'}finally{if(submit){submit.disabled=false;submit.textContent='متابعة'}}return}if(role==='teacher'){
 if(!supabaseClient){$('loginError').textContent='خدمة التحقق غير متاحة؛ حدّثي الصفحة.';return}
 const submit=e.currentTarget.querySelector('button[type="submit"]');
 if(submit){submit.disabled=true;submit.textContent='جارٍ التحقق...'}
 try{
  const {data,error}=await supabaseClient.functions.invoke('teacher-portal',{body:{action:'lookup',name:String(f.get('name')).trim(),code:String(f.get('code')).trim()}});
  if(error)throw error;
  if(!data?.teacher||!Array.isArray(data.students))throw new Error(data?.error||'الاسم أو الرمز غير صحيح.');
  teacher={id:data.teacher.id,name:data.teacher.full_name,subject:data.teacher.subject_name,subjectId:data.teacher.subject_id,code:String(f.get('code')).trim(),students:data.students.map(x=>({id:x.id,name:x.full_name,className:x.class_name,number:x.student_no||''}))};
  show('teacher');teacherView('overview');
 }catch(err){$('loginError').textContent=err.message||'تعذر التحقق من الرمز.'}
 finally{if(submit){submit.disabled=false;submit.textContent='متابعة'}}
 return
}else if(role==='parent-register'){
 const submit=e.currentTarget.querySelector('button[type="submit"]');
 try{
  const {data,error}=await supabaseClient.functions.invoke('parent-portal',{body:{action:'register',parent_name:String(f.get('parent_name')||'').trim(),phone:String(f.get('phone')||'').trim(),student_name:String(f.get('student_name')||'').trim(),student_no:String(f.get('student_no')||'').trim(),code:String(f.get('code')||'')}});
  if(error)throw error;if(!data?.success)throw new Error(data?.error||'تعذر إرسال الطلب.');
  $('loginError').textContent='';$('loginForm').innerHTML='<div class="panel" style="text-align:center"><h2>تم إرسال طلبك بنجاح</h2><p>سيظهر طلبك لدى إدارة المدرسة للمراجعة. لن يعمل الرمز إلا بعد موافقة الإدارة.</p><button class="btn primary" type="button" onclick="login(\'parent\')">العودة لتسجيل الدخول</button></div>';
 }catch(err){$('loginError').textContent=err.message||'تعذر إرسال الطلب.'}
 if(submit){submit.disabled=false;submit.textContent='إرسال طلب الموافقة'}
 return;
}else{
 const code=String(f.get('code')||'').trim();
 if(!supabaseClient){$('loginError').textContent='خدمة التحقق غير متاحة.';return}
 const submit=e.currentTarget.querySelector('button[type="submit"]');
 try{const {data,error}=await supabaseClient.functions.invoke('parent-portal',{body:{action:'lookup',code}});if(error)throw error;if(!data||!data.student)throw new Error(data?.error||'الرمز غير صحيح أو غير مفعّل.');parent=data.student;show('parent');renderParentRemote(data)}
 catch(err){$('loginError').textContent=err.message||'تعذر التحقق من الرمز.'}
 if(submit){submit.disabled=false;submit.textContent='تسجيل الدخول'}
}}});
function parentRegisterForm(){
 role='parent-register';
 $('loginTitle').textContent='إنشاء حساب وليّ أمر';
 $('loginError').textContent='';
 $('loginForm').innerHTML='<div class="field"><label>اسم وليّ الأمر</label><input name="parent_name" required maxlength="120"></div><div class="field"><label>رقم الهاتف</label><input name="phone" type="tel" required maxlength="30"></div><div class="field"><label>اسم الطالبة</label><input name="student_name" required maxlength="160"></div><div class="field"><label>الرقم الدراسي للطالبة (إن وجد)</label><input name="student_no" maxlength="40"></div><div class="field"><label>اختاري رمزك السري</label><input name="code" type="password" minlength="8" maxlength="64" required><small class="muted">من 8 إلى 64 حرفًا أو رقمًا.</small></div><button class="btn primary" type="submit">إرسال طلب الموافقة</button><button class="btn soft" type="button" onclick="login(\'parent\')">رجوع</button>';
 show('login');
}
function logout(go=true){teacher=null;parent=null;if(role==='admin'&&supabaseClient)supabaseClient.auth.signOut();role='';if(go)show('portal')}
function head(t,d,btn=''){return '<div class="viewhead"><div><h1>'+t+'</h1><p>'+d+'</p></div>'+btn+'</div>'}
function stat(t,n){return '<div class="stat"><span>'+t+'</span><b>'+n+'</b></div>'}
function navActive(sel,attr,val){document.querySelectorAll(sel).forEach(b=>b.classList.toggle('active',b.getAttribute(attr)===val))}
async function adminView(v){
 navActive('#admin [data-view]','data-view',v);
 const r=$('adminContent');
 if(v==='overview'){
  r.innerHTML=head('مرحباً بكِ في آفاق','جارٍ تحميل مؤشرات المدرسة من قاعدة البيانات...')+'<div class="panel"><p class="muted">يتم التحقق من الاتصال بقاعدة البيانات.</p></div>';
  try{
   if(!supabaseClient)throw new Error('خدمة قاعدة البيانات غير متاحة.');
   const [students,teachers,grades,attendance]=await Promise.all([
    supabaseClient.from('students').select('id',{count:'exact',head:true}).eq('is_active',true),
    supabaseClient.from('teachers').select('id',{count:'exact',head:true}).eq('is_active',true),
    supabaseClient.from('grades').select('id',{count:'exact',head:true}),
    supabaseClient.from('attendance_records').select('attendance_date')
   ]);
   for(const x of [students,teachers,grades,attendance])if(x.error)throw x.error;
   const attendanceDays=new Set((attendance.data||[]).map(x=>x.attendance_date).filter(Boolean)).size;
   r.innerHTML=head('مرحباً بكِ في آفاق','مؤشرات مباشرة من قاعدة بيانات المدرسة.')+
    '<div class="stats">'+stat('الطالبات النشطات',students.count??0)+stat('المعلمات النشطات',teachers.count??0)+stat('أيام الحضور المسجلة',attendanceDays)+stat('الدرجات المسجلة',grades.count??0)+'</div>'+
    '<div class="panel"><h2>الانطلاق السريع</h2><div class="quick"><button class="btn soft" onclick="adminView(\'students\')">إدارة الطالبات</button><button class="btn soft" onclick="adminView(\'attendance\')">الحضور والغياب</button><button class="btn soft" onclick="adminView(\'teachers\')">المعلمات</button><button class="btn soft" onclick="adminView(\'grades\')">الدرجات</button><button class="btn soft" onclick="adminView(\'reports\')">التقارير</button></div></div>'+
    '<div class="panel"><h2>حالة البيانات</h2><p class="muted">الأرقام أعلاه مقروءة مباشرة من Supabase وتتحدث عند فتح لوحة الإدارة. الاستدعاءات والتقارير والتوصيات لم تُنقل بعد بالكامل من التخزين المحلي.</p></div>';
  }catch(err){
   r.innerHTML=head('لوحة الإدارة','تعذر تحميل المؤشرات المباشرة.')+'<div class="panel"><p class="error">'+esc(err.message||'حدث خطأ أثناء الاتصال بقاعدة البيانات.')+'</p><button class="btn soft" onclick="adminView(\'overview\')">إعادة المحاولة</button></div>';
  }
  return;
 }
 if(v==='classes')classesView(r);
 if(v==='students')studentsView(r);
 if(v==='teachers')teachersView(r);
 if(v==='attendance')attendanceView(r);
 if(v==='grades')adminGradesView(r);
 if(v==='results')resultsComingSoon(r);
 if(v==='finance')financeView(r);
 if(v==='parent-requests')parentRequestsView(r);
 if(v==='summons')summonsView(r);
 if(v==='reports')reportsView(r);
 if(v==='backup')backupView(r);
}
async function parentRequestsView(r){
 r.innerHTML=head('طلبات تسجيل أولياء الأمور','راجعي البيانات واربطِي كل طلب بالطالبة الصحيحة قبل الموافقة.')+'<div class="panel">جارٍ تحميل الطلبات...</div>';
 try{
  const [req,st,cl]=await Promise.all([supabaseClient.functions.invoke('parent-portal',{body:{action:'list_requests'}}),supabaseClient.from('students').select('id,full_name,student_no,class_id').eq('is_active',true).order('full_name'),supabaseClient.from('school_classes').select('id,name')]);
  if(req.error)throw req.error;if(req.data?.error)throw new Error(req.data.error);if(st.error)throw st.error;if(cl.error)throw cl.error;
  const classMap=new Map((cl.data||[]).map(x=>[x.id,x.name]));
  const pending=(req.data.requests||[]).filter(x=>x.status==='pending');
  const rows=pending.map(x=>'<tr><td><b>'+esc(x.parent_name)+'</b><small class="muted" style="display:block">'+esc(x.phone)+'</small></td><td>'+esc(x.student_name)+'<small class="muted" style="display:block">'+esc(x.student_no||'')+'</small></td><td><select class="control" id="parentStudent_'+x.id+'"><option value="">اختاري الطالبة</option>'+(st.data||[]).map(y=>'<option value="'+y.id+'" '+(x.student_no&&x.student_no===y.student_no?'selected':'')+'>'+esc(y.full_name)+' — '+esc(y.student_no||'')+' — '+esc(classMap.get(y.class_id)||'')+'</option>').join('')+'</select></td><td><button class="mini" onclick="parentRequestApprove(\''+x.id+'\')">موافقة</button> <button class="mini" onclick="parentRequestReject(\''+x.id+'\')">رفض</button></td></tr>').join('');
  r.innerHTML=head('طلبات تسجيل أولياء الأمور','لا يُفعّل الحساب إلا بعد الموافقة وربطه بالطالبة الصحيحة.')+'<div class="stats">'+stat('طلبات معلّقة',pending.length)+'</div><div class="panel"><div class="tablewrap"><table class="data"><thead><tr><th>ولي الأمر</th><th>بيانات الطالبة المطلوبة</th><th>ربط بالطالبة المسجلة</th><th>القرار</th></tr></thead><tbody>'+(rows||'<tr><td colspan="4" class="empty">لا توجد طلبات معلّقة.</td></tr>')+'</tbody></table></div></div>';
 }catch(e){r.innerHTML=head('طلبات تسجيل أولياء الأمور','تعذر تحميل الطلبات.')+'<div class="panel"><p class="error">'+esc(e.message||'حدث خطأ.')+'</p></div>'}
}
async function parentRequestApprove(id){
 const studentId=$('parentStudent_'+id)?.value;if(!studentId){toast('اختاري الطالبة أولاً.');return}
 if(!confirm('تأكدي من هوية ولي الأمر وارتباطه بالطالبة قبل الموافقة.'))return;
 try{const {data,error}=await supabaseClient.functions.invoke('parent-portal',{body:{action:'approve_request',request_id:id,student_id:studentId}});if(error)throw error;if(!data?.success)throw new Error(data?.error||'تعذرت الموافقة.');toast('تمت الموافقة وتفعيل الحساب.');parentRequestsView(document.getElementById('adminContent'))}catch(e){toast(e.message||'تعذرت الموافقة.')}
}
async function parentRequestReject(id){
 if(!confirm('هل تريدين رفض الطلب؟'))return;
 try{const {data,error}=await supabaseClient.functions.invoke('parent-portal',{body:{action:'reject_request',request_id:id}});if(error)throw error;if(!data?.success)throw new Error(data?.error||'تعذر الرفض.');toast('تم رفض الطلب.');parentRequestsView(document.getElementById('adminContent'))}catch(e){toast(e.message||'تعذر الرفض.')}
}
function resultsComingSoon(r){r.innerHTML=head('حصاد آفاق — النتائج','مساحة مخصصة للنتائج الدراسية، وسيُستكمل تطويرها في مرحلة لاحقة.')+'<section class="result-hero"><div><span>✦ حصاد آفاق</span><h2>لكل جهدٍ ثمرة، ولكل طالبةٍ حكاية نجاح</h2><p>نعمل على إعداد هذه المساحة لتكون تجربة مميزة وواضحة عند اكتمال تطويرها.</p></div><div class="result-hero-mark">✧</div></section><div class="panel" style="text-align:center;padding:34px 22px"><div style="font-size:30px;color:#ad4777;margin-bottom:10px">❝</div><h2 style="color:#713653">«لكلِّ مجتهدٍ نصيب، ولكلِّ خطوةٍ صادقةٍ أثر.»</h2><p class="muted">قسم النتائج قيد التطوير، ولن تُعرض فيه درجات أو نتائج في الوقت الحالي.</p></div>'}


let financeStudents=[],financeTransactions=[],financeExpenses=[];
async function financeView(r){
 r.innerHTML=head('الشؤون المالية','إدارة الرسوم والمقبوضات والمصروفات والإيصالات والتقارير للعام الدراسي 2026 / 2027.')+'<div class="panel"><p class="muted">جارٍ تحميل السجلات المالية...</p></div>';
 try{
  const [st,cl,fr,tr,ex,fs]=await Promise.all([
   supabaseClient.from('students').select('id,full_name,student_no,class_id').eq('is_active',true).order('full_name'),
   supabaseClient.from('school_classes').select('id,name,stage').eq('is_active',true),
   supabaseClient.from('student_financial_accounts').select('student_id,annual_amount,paid_amount,notes'),
   supabaseClient.from('finance_transactions').select('id,student_id,amount,payment_date,payment_method,receipt_number,notes,created_at').order('created_at',{ascending:false}).limit(300),
   supabaseClient.from('finance_expenses').select('id,amount,expense_date,category,description,created_at').order('expense_date',{ascending:false}).limit(300),
   supabaseClient.from('finance_fee_settings').select('stage_name,annual_fee')
  ]);
  for(const x of [st,cl,fr,tr,ex,fs])if(x.error)throw x.error;
  const classes=new Map((cl.data||[]).map(x=>[x.id,x])),accounts=new Map((fr.data||[]).map(x=>[x.student_id,x])),fees=new Map((fs.data||[]).map(x=>[x.stage_name,x.annual_fee]));
  financeStudents=(st.data||[]).map(s=>{const c=classes.get(s.class_id)||{},stage=String(c.stage||c.name||''),defaultFee=/ثالث|الثالث/.test(stage)?3000:/ثان[يى]|الثاني|تانية/.test(stage)?2700:/أول|اول|الأول|اولى/.test(stage)?2500:0,a=accounts.get(s.id)||{};return {...s,className:c.name||'—',stage,amount:Number(a.annual_amount??([...fees].find(([k])=>stage.includes(k))?.[1])??defaultFee),paid:Number(a.paid_amount||0),notes:a.notes||''}});
  financeTransactions=tr.data||[];financeExpenses=ex.data||[];
  renderFinance(r);
 }catch(e){r.innerHTML=head('الشؤون المالية','تعذر تحميل البيانات المالية.')+'<div class="panel"><p class="error">'+esc(e.message||'حدث خطأ أثناء الاتصال.')+'</p><p class="muted">تأكدي من تنفيذ ملف التهيئة المالية الجديد في Supabase SQL Editor.</p><button class="btn soft" onclick="financeView(document.getElementById(\\'adminContent\\'))">إعادة المحاولة</button></div>'}
}
function renderFinance(r){
 const total=financeStudents.reduce((n,s)=>n+s.amount,0),paid=financeStudents.reduce((n,s)=>n+s.paid,0),remaining=Math.max(0,total-paid),expenses=financeExpenses.reduce((n,x)=>n+Number(x.amount||0),0);
 const rows=financeStudents.map((s,i)=>{const left=Math.max(0,s.amount-s.paid),pct=s.amount>0?Math.min(100,s.paid/s.amount*100):0;return '<tr><td>'+(i+1)+'</td><td><b>'+esc(s.full_name)+'</b><small class="muted" style="display:block">'+esc(s.student_no||'')+'</small></td><td>'+esc(s.className)+'</td><td>'+s.amount.toLocaleString('ar-LY')+' د.ل</td><td>'+s.paid.toLocaleString('ar-LY')+' د.ل</td><td><b>'+left.toLocaleString('ar-LY')+' د.ل</b><div class="finance-progress"><i style="width:'+pct+'%"></i></div></td><td><div class="actions"><button class="mini" onclick="financeEdit(\\''+s.id+'\\')">تحديد الرسوم</button><button class="mini" onclick="financePayment(\\''+s.id+'\\')">تسجيل قبض</button></div></td></tr>'}).join('');
 const receipts=financeTransactions.slice(0,35).map(t=>{const s=financeStudents.find(x=>x.id===t.student_id);return '<tr><td>'+esc(t.receipt_number||'—')+'</td><td>'+esc(s?.full_name||'طالبة غير نشطة')+'</td><td>'+Number(t.amount).toLocaleString('ar-LY')+' د.ل</td><td>'+esc(t.payment_date||'—')+'</td><td>'+esc(t.payment_method||'نقدي')+'</td><td><button class="mini" onclick="financePrintReceipt(\\''+t.id+'\\')">طباعة الإيصال</button></td></tr>'}).join('');
 const expenseRows=financeExpenses.slice(0,35).map(x=>'<tr><td>'+esc(x.expense_date)+'</td><td>'+esc(x.category)+'</td><td>'+esc(x.description)+'</td><td>'+Number(x.amount).toLocaleString('ar-LY')+' د.ل</td></tr>').join('');
 r.innerHTML=head('الشؤون المالية','قسم إداري خاص بإدخال البيانات المالية وإدارتها.','<button class="btn primary" onclick="financeExpenseForm()">＋ تسجيل مصروف</button> <button class="btn soft" onclick="financeFeeSettings()">تحديد رسوم المراحل</button>')+
 '<div class="stats">'+stat('إجمالي الرسوم',total.toLocaleString('ar-LY')+' د.ل')+stat('المقبوضات',paid.toLocaleString('ar-LY')+' د.ل')+stat('المتبقي',remaining.toLocaleString('ar-LY')+' د.ل')+stat('المصروفات',expenses.toLocaleString('ar-LY')+' د.ل')+'</div>'+
 '<div class="panel"><h2>حسابات الطالبات وتسجيل المقبوضات</h2><div class="toolbar"><input id="financeSearch" class="control" placeholder="بحث باسم الطالبة..." oninput="financeFilter()"><select id="financeClass" class="control" onchange="financeFilter()"><option value="">كل الفصول</option>'+[...new Set(financeStudents.map(s=>s.className))].map(c=>'<option value="'+esc(c)+'">'+esc(c)+'</option>').join('')+'</select></div><div class="tablewrap"><table class="data"><thead><tr><th>#</th><th>الطالبة</th><th>الفصل</th><th>الرسوم</th><th>المقبوض</th><th>المتبقي</th><th>الإجراءات</th></tr></thead><tbody id="financeRows">'+rows+'</tbody></table></div></div>'+
 '<div class="panel"><div class="viewhead"><div><h2>سجل المقبوضات والإيصالات</h2><p>كل دفعة مسجلة لها رقم إيصال مستقل.</p></div></div><div class="tablewrap"><table class="data"><thead><tr><th>رقم الإيصال</th><th>الطالبة</th><th>المبلغ</th><th>التاريخ</th><th>طريقة الدفع</th><th>الإجراء</th></tr></thead><tbody>'+(receipts||'<tr><td colspan="6" class="empty">لا توجد مقبوضات مسجلة.</td></tr>')+'</tbody></table></div></div>'+
 '<div class="panel"><h2>سجل المصروفات</h2><div class="tablewrap"><table class="data"><thead><tr><th>التاريخ</th><th>البند</th><th>البيان</th><th>المبلغ</th></tr></thead><tbody>'+(expenseRows||'<tr><td colspan="4" class="empty">لا توجد مصروفات مسجلة.</td></tr>')+'</tbody></table></div></div>'+
 '<div class="panel"><h2>التقرير المالي المختصر</h2><div class="stats">'+stat('صافي المقبوضات بعد المصروفات',(paid-expenses).toLocaleString('ar-LY')+' د.ل')+stat('عدد عمليات القبض',financeTransactions.length)+stat('عدد المصروفات',financeExpenses.length)+'</div><button class="btn soft" onclick="financePrintReport()">طباعة التقرير المالي</button></div>';
}
function financeFilter(){const q=($('financeSearch')?.value||'').trim().toLowerCase(),c=$('financeClass')?.value||'',body=$('financeRows');if(!body)return;const list=financeStudents.filter(s=>s.full_name.toLowerCase().includes(q)&&(!c||s.className===c));body.innerHTML=list.map((s,i)=>{const left=Math.max(0,s.amount-s.paid),pct=s.amount>0?Math.min(100,s.paid/s.amount*100):0;return '<tr><td>'+(i+1)+'</td><td>'+esc(s.full_name)+'</td><td>'+esc(s.className)+'</td><td>'+s.amount.toLocaleString('ar-LY')+' د.ل</td><td>'+s.paid.toLocaleString('ar-LY')+' د.ل</td><td>'+left.toLocaleString('ar-LY')+' د.ل<div class="finance-progress"><i style="width:'+pct+'%"></i></div></td><td><div class="actions"><button class="mini" onclick="financeEdit(\\''+s.id+'\\')">تحديد الرسوم</button><button class="mini" onclick="financePayment(\\''+s.id+'\\')">تسجيل قبض</button></div></td></tr>'}).join('')||'<tr><td colspan="7" class="empty">لا توجد نتائج مطابقة.</td></tr>'}
function financeEdit(id){const s=financeStudents.find(x=>x.id===id);if(!s)return;modal('تحديد الرسوم السنوية — '+esc(s.full_name),'<form id="financeForm"><div class="field"><label>الرسوم السنوية (د.ل)</label><input name="amount" type="number" min="0" step="0.01" required value="'+s.amount+'"></div><div class="field"><label>ملاحظات</label><textarea name="notes" rows="2">'+esc(s.notes)+'</textarea></div><div class="modalactions"><button class="btn primary" type="submit">حفظ الرسوم</button><button class="btn soft" type="button" onclick="closeModal()">إلغاء</button></div></form>');$('financeForm').onsubmit=async e=>{e.preventDefault();const f=new FormData(e.currentTarget),amount=Number(f.get('amount'));if(!Number.isFinite(amount)||amount<0||amount<s.paid){toast('الرسوم لا يمكن أن تقل عن المبلغ المقبوض.');return}const {error}=await supabaseClient.from('student_financial_accounts').upsert({student_id:id,annual_amount:amount,paid_amount:s.paid,notes:String(f.get('notes')||'').trim()||null,updated_at:new Date().toISOString()},{onConflict:'student_id'});if(error){toast('تعذر حفظ الرسوم: '+error.message);return}closeModal();toast('تم حفظ رسوم الطالبة');financeView($('adminContent'))}}
function financePayment(id){const s=financeStudents.find(x=>x.id===id);if(!s)return;modal('تسجيل مقبوضات — '+esc(s.full_name),'<form id="paymentForm"><div class="field"><label>المبلغ المقبوض (د.ل)</label><input name="amount" type="number" min="0.01" step="0.01" max="'+Math.max(0,s.amount-s.paid)+'" required></div><div class="field"><label>تاريخ الدفع</label><input name="date" type="date" value="'+today()+'" required></div><div class="field"><label>طريقة الدفع</label><select name="method"><option>نقدي</option><option>تحويل مصرفي</option><option>إيداع</option><option>أخرى</option></select></div><div class="field"><label>ملاحظات</label><input name="notes" maxlength="250"></div><p class="muted">المتبقي قبل الدفعة: '+Math.max(0,s.amount-s.paid).toLocaleString('ar-LY')+' د.ل</p><div class="modalactions"><button class="btn primary" type="submit">حفظ وإصدار إيصال</button><button class="btn soft" type="button" onclick="closeModal()">إلغاء</button></div></form>');$('paymentForm').onsubmit=async e=>{e.preventDefault();const f=new FormData(e.currentTarget),amount=Number(f.get('amount'));if(!Number.isFinite(amount)||amount<=0||amount>s.amount-s.paid){toast('المبلغ يتجاوز المتبقي أو غير صحيح.');return}const accountSave=await supabaseClient.from('student_financial_accounts').upsert({student_id:id,annual_amount:s.amount,paid_amount:s.paid},{onConflict:'student_id'});if(accountSave.error){toast('تعذر تجهيز حساب الطالبة: '+accountSave.error.message);return}const receipt='AFQ-'+Date.now().toString().slice(-9);const {error}=await supabaseClient.from('finance_transactions').insert({student_id:id,amount,payment_date:String(f.get('date')),payment_method:String(f.get('method')),receipt_number:receipt,notes:String(f.get('notes')||'').trim()||null});if(error){toast('تعذر تسجيل المقبوض: '+error.message);return}closeModal();toast('تم تسجيل الدفعة وإصدار الإيصال '+receipt);await financeView($('adminContent'));const tx=financeTransactions.find(x=>x.receipt_number===receipt);if(tx)financePrintReceipt(tx.id)}}
function financeExpenseForm(){modal('تسجيل مصروف جديد','<form id="expenseForm"><div class="field"><label>بند المصروف</label><input name="category" required maxlength="100" placeholder="مثلاً: أدوات تعليمية"></div><div class="field"><label>البيان والتفاصيل</label><textarea name="description" required maxlength="500"></textarea></div><div class="field"><label>المبلغ (د.ل)</label><input name="amount" type="number" min="0.01" step="0.01" required></div><div class="field"><label>التاريخ</label><input name="date" type="date" value="'+today()+'" required></div><button class="btn primary" type="submit">حفظ المصروف</button></form>');$('expenseForm').onsubmit=async e=>{e.preventDefault();const f=new FormData(e.currentTarget),amount=Number(f.get('amount'));if(!Number.isFinite(amount)||amount<=0)return toast('أدخلي مبلغاً صحيحاً.');const {error}=await supabaseClient.from('finance_expenses').insert({category:String(f.get('category')).trim(),description:String(f.get('description')).trim(),amount,expense_date:String(f.get('date'))});if(error){toast('تعذر حفظ المصروف: '+error.message);return}closeModal();toast('تم تسجيل المصروف');financeView($('adminContent'))}}
function financeFeeSettings(){const stages=[{name:'الثالث',label:'الثالثة',value:3000},{name:'الثاني',label:'الثانية',value:2700},{name:'أول',label:'الأولى',value:2500}];modal('تحديد رسوم المراحل الدراسية','<form id="feeSettingsForm">'+stages.map(x=>'<div class="field"><label>رسوم المرحلة '+x.label+' (د.ل)</label><input type="number" min="0" step="0.01" name="'+x.name+'" value="'+x.value+'" required></div>').join('')+'<p class="muted">تُطبّق الرسوم المحددة على حسابات الطالبات التي لم يُحدد لها مبلغ خاص بعد.</p><button class="btn primary" type="submit">حفظ رسوم المراحل</button></form>');$('feeSettingsForm').onsubmit=async e=>{e.preventDefault();const f=new FormData(e.currentTarget),items=stages.map(x=>({stage_name:x.name,annual_fee:Number(f.get(x.name))}));const {error}=await supabaseClient.from('finance_fee_settings').upsert(items,{onConflict:'stage_name'});if(error){toast('تعذر حفظ رسوم المراحل: '+error.message);return}closeModal();toast('تم حفظ رسوم المراحل');financeView($('adminContent'))}}
function financePrintReceipt(id){const t=financeTransactions.find(x=>x.id===id);if(!t)return;const s=financeStudents.find(x=>x.id===t.student_id),w=window.open('','_blank','width=760,height=700');if(!w){toast('اسمحي بفتح النوافذ المنبثقة لطباعة الإيصال.');return}w.document.write('<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><title>إيصال قبض</title><style>body{font-family:Arial,sans-serif;padding:35px;color:#183c5a}main{border:2px solid #245b87;border-radius:16px;padding:28px;max-width:650px;margin:auto}h1{text-align:center;color:#245b87}.line{display:flex;justify-content:space-between;border-bottom:1px solid #ddd;padding:13px 0}.foot{text-align:center;margin-top:40px}</style><main><h1>ثانوية الجيل الجديد بنات</h1><h2 style="text-align:center">إيصال قبض</h2><div class="line"><b>رقم الإيصال</b><span>'+esc(t.receipt_number)+'</span></div><div class="line"><b>اسم الطالبة</b><span>'+esc(s?.full_name||'—')+'</span></div><div class="line"><b>المبلغ المقبوض</b><span>'+Number(t.amount).toLocaleString('ar-LY')+' دينار ليبي</span></div><div class="line"><b>تاريخ الدفع</b><span>'+esc(t.payment_date)+'</span></div><div class="line"><b>طريقة الدفع</b><span>'+esc(t.payment_method||'—')+'</span></div><div class="line"><b>ملاحظات</b><span>'+esc(t.notes||'—')+'</span></div><div class="foot">شكراً لثقتكم وتعاونكم<br>تصميم وتطوير أميمة مفتاح محمد المصراتي</div></main><script>window.onload=()=>window.print()<\/script></html>');w.document.close()}
function financePrintReport(){const total=financeStudents.reduce((n,s)=>n+s.amount,0),paid=financeStudents.reduce((n,s)=>n+s.paid,0),expenses=financeExpenses.reduce((n,x)=>n+Number(x.amount||0),0),w=window.open('','_blank','width=850,height=750');if(!w)return toast('اسمحي بفتح النوافذ المنبثقة للطباعة.');w.document.write('<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><title>التقرير المالي</title><style>body{font-family:Arial;padding:30px;color:#183c5a}h1{text-align:center}table{width:100%;border-collapse:collapse}td,th{border:1px solid #bbb;padding:9px;text-align:right}</style><h1>التقرير المالي — ثانوية الجيل الجديد بنات</h1><p>إجمالي الرسوم: '+total.toLocaleString('ar-LY')+' د.ل</p><p>المقبوضات: '+paid.toLocaleString('ar-LY')+' د.ل</p><p>المتبقي: '+Math.max(0,total-paid).toLocaleString('ar-LY')+' د.ل</p><p>المصروفات: '+expenses.toLocaleString('ar-LY')+' د.ل</p><p>صافي المقبوضات بعد المصروفات: '+(paid-expenses).toLocaleString('ar-LY')+' د.ل</p><table><tr><th>الطالبة</th><th>المرحلة</th><th>الرسوم</th><th>المقبوض</th><th>المتبقي</th></tr>'+financeStudents.map(s=>'<tr><td>'+esc(s.full_name)+'</td><td>'+esc(s.className)+'</td><td>'+s.amount+'</td><td>'+s.paid+'</td><td>'+Math.max(0,s.amount-s.paid)+'</td></tr>').join('')+'</table><script>window.onload=()=>window.print()<\/script>');w.document.close()}

let adminGradesCache=[];
async function adminGradesView(r){
 r.innerHTML=head('الدرجات والتقييمات','تُحفظ الدرجات مباشرة في قاعدة بيانات آفاق.','<button class="btn primary" onclick="adminGradeForm()">＋ إضافة درجة</button>')+'<div class="panel"><p class="muted">جارٍ تحميل الدرجات...</p></div>';
 try{const [gr,st,tr,su]=await Promise.all([supabaseClient.from('grades').select('id,student_id,teacher_id,subject_id,term,assessment_name,score,max_score,notes,created_at').order('created_at',{ascending:false}),supabaseClient.from('students').select('id,full_name').eq('is_active',true),supabaseClient.from('teachers').select('id,full_name').eq('is_active',true),supabaseClient.from('subjects').select('id,name').eq('is_active',true)]);for(const x of [gr,st,tr,su])if(x.error)throw x.error;adminGradesCache=gr.data||[];const sm=new Map((st.data||[]).map(x=>[x.id,x.full_name])),tm=new Map((tr.data||[]).map(x=>[x.id,x.full_name])),mm=new Map((su.data||[]).map(x=>[x.id,x.name]));window.gradeOpts={students:st.data||[],teachers:tr.data||[],subjects:su.data||[]};r.innerHTML=head('الدرجات والتقييمات','تُحفظ الدرجات مباشرة في قاعدة بيانات آفاق.','<button class="btn primary" onclick="adminGradeForm()">＋ إضافة درجة</button>')+'<div class="panel"><div class="tablewrap"><table class="data"><thead><tr><th>الطالبة</th><th>المعلمة</th><th>المادة</th><th>الفترة</th><th>التقييم</th><th>الدرجة</th></tr></thead><tbody>'+(adminGradesCache.map(g=>'<tr><td>'+esc(sm.get(g.student_id)||'—')+'</td><td>'+esc(tm.get(g.teacher_id)||'—')+'</td><td>'+esc(mm.get(g.subject_id)||'—')+'</td><td>'+esc(g.term||'—')+'</td><td>'+esc(g.assessment_name||'—')+'</td><td>'+esc(g.score)+' / '+esc(g.max_score)+'</td></tr>').join('')||'<tr><td colspan="6" class="empty">لا توجد درجات مسجلة.</td></tr>')+'</tbody></table></div></div>';}catch(e){r.innerHTML=head('الدرجات والتقييمات','تعذر تحميل الدرجات.')+'<div class="panel error">'+esc(e.message||'خطأ في الاتصال')+'</div>'}
}

let finalResultsCache={grades:[],students:[],classes:[],subjects:[]};
async function adminResultsView(r){
 r.innerHTML=head('حصاد آفاق — النتائج النهائية','كشف أنيق يجمع درجات كل طالبة حسب الفترة المختارة.')+'<div class="panel"><p class="muted">جارٍ تجهيز كشوف النتائج...</p></div>';
 if(!supabaseClient){r.innerHTML=head('حصاد آفاق — النتائج النهائية','تعذر الاتصال بقاعدة البيانات.')+'<div class="panel error">خدمة قاعدة البيانات غير متاحة.</div>';return}
 try{
  const [gr,st,cl,su]=await Promise.all([
   supabaseClient.from('grades').select('id,student_id,subject_id,term,score,max_score,assessment_name,created_at').order('created_at',{ascending:false}),
   supabaseClient.from('students').select('id,full_name,class_id').eq('is_active',true).order('full_name'),
   supabaseClient.from('school_classes').select('id,name').eq('is_active',true),
   supabaseClient.from('subjects').select('id,name')
  ]);
  for(const x of [gr,st,cl,su])if(x.error)throw x.error;
  finalResultsCache={grades:gr.data||[],students:st.data||[],classes:cl.data||[],subjects:su.data||[]};
  renderAdminResults(r);
 }catch(err){r.innerHTML=head('حصاد آفاق — النتائج النهائية','تعذر تحميل النتائج.')+'<div class="panel error">'+esc(err.message||'حدث خطأ أثناء الاتصال.')+'</div><button class="btn soft" onclick="adminResultsView(document.getElementById(&quot;adminContent&quot;))">إعادة المحاولة</button>'}
}
function renderAdminResults(r){
 const d=finalResultsCache,terms=[...new Set(d.grades.map(g=>g.term).filter(Boolean))];
 const preferred=terms.includes('الامتحان النهائي')?'الامتحان النهائي':(terms[0]||'');
 const term=$('resultTerm')?.value||preferred,classId=$('resultClass')?.value||'',search=($('resultSearch')?.value||'').trim().toLowerCase();
 const termOptions=terms.map(t=>'<option value="'+esc(t)+'" '+(t===term?'selected':'')+'>'+esc(t)+'</option>').join('');
 const classOptions=d.classes.map(c=>'<option value="'+esc(c.id)+'" '+(c.id===classId?'selected':'')+'>'+esc(c.name)+'</option>').join('');
 const subjectNames=new Map(d.subjects.map(s=>[s.id,s.name])),classNames=new Map(d.classes.map(c=>[c.id,c.name]));
 const studentRows=d.students.filter(s=>!classId||s.class_id===classId).filter(s=>s.full_name.toLowerCase().includes(search)).map(s=>{
  const rows=d.grades.filter(g=>g.student_id===s.id&&g.term===term&&Number(g.max_score)>0),bySubject=new Map();
  rows.forEach(g=>{const k=g.subject_id||'unknown';if(!bySubject.has(k))bySubject.set(k,{score:0,max:0});const x=bySubject.get(k);x.score+=Number(g.score)||0;x.max+=Number(g.max_score)||0});
  const subjects=[...bySubject.entries()].filter(([,x])=>x.max>0).map(([id,x])=>({name:subjectNames.get(id)||'مادة غير محددة',score:x.score,max:x.max,pct:x.score/x.max*100}));
  if(!subjects.length)return null;
  return {...s,subjects,average:subjects.reduce((n,x)=>n+x.pct,0)/subjects.length};
 }).filter(Boolean).sort((a,b)=>b.average-a.average);
 const cards=studentRows.map((s,i)=>'<article class="result-card"><div class="result-card-top"><div class="result-rank">'+String(i+1).padStart(2,'0')+'</div><div class="result-student"><b>'+esc(s.full_name)+'</b><small>'+esc(classNames.get(s.class_id)||'فصل غير محدد')+' · '+s.subjects.length+' مواد</small></div><div class="result-average"><strong>'+s.average.toFixed(1)+'%</strong><small>المعدل</small></div></div><div class="result-progress"><i style="width:'+Math.max(0,Math.min(100,s.average))+'%"></i></div><div class="result-card-bottom"><span>'+esc(resultLevel(s.average))+'</span><button class="mini result-print" data-id="'+esc(s.id)+'" data-term="'+esc(term)+'">عرض وطباعة الكشف ←</button></div></article>').join('');
 r.innerHTML=head('حصاد آفاق — النتائج النهائية','من هنا تتحول الدرجات إلى صورة واضحة ومشرقة عن التحصيل الدراسي.','<button class="btn soft" onclick="window.print()">طباعة قائمة النتائج</button>')+
 '<div class="result-hero"><div><span>✦ لوحة النتائج</span><h2>لكل جهدٍ ثمرة، ولكل طالبةٍ حكاية نجاح</h2><p>تابعي المعدلات وكشوف المواد في مكان واحد.</p></div><div class="result-hero-mark">✧</div></div>'+
 '<div class="panel result-tools"><div class="field"><label>الفترة الدراسية</label><select id="resultTerm" class="control" '+(!terms.length?'disabled':'')+'>'+termOptions+'</select></div><div class="field"><label>الفصل</label><select id="resultClass" class="control"><option value="">كل الفصول</option>'+classOptions+'</select></div><div class="field"><label>البحث عن طالبة</label><input id="resultSearch" class="control" placeholder="اكتبي اسم الطالبة..." value="'+esc(search)+'"></div></div>'+
 '<div class="result-note">ملاحظة: المعدل المعروض متوسط نسب المواد التي لها درجات مسجلة في الفترة المختارة. هذه قراءة حسابية أولية وليست اعتمادًا رسميًا للنتيجة أو احتسابًا سنويًا؛ فالنتيجة السنوية تحتاج إلى تحديد أوزان الفترات من إدارة المدرسة.</div>'+
 '<div class="result-summary"><div><b>'+studentRows.length+'</b><span>طالبة لديهن درجات</span></div><div><b>'+(studentRows.length?(studentRows.reduce((n,s)=>n+s.average,0)/studentRows.length).toFixed(1)+'%':'—')+'</b><span>متوسط المجموعة</span></div><div><b>'+(studentRows.length?studentRows[0].average.toFixed(1)+'%':'—')+'</b><span>أعلى معدل مسجل</span></div></div>'+
 '<div class="result-list">'+(cards||'<div class="panel empty">'+(terms.length?'لا توجد درجات لهذه الفترة أو لم يطابق البحث أي طالبة.':'لا توجد درجات مسجلة بعد؛ ابدئي بإدخال درجات المواد من قسم الدرجات.')+'</div>')+'</div>';
 ['resultTerm','resultClass'].forEach(id=>{const el=$(id);if(el)el.addEventListener('change',()=>renderAdminResults(r))});
 const searchEl=$('resultSearch');if(searchEl)searchEl.addEventListener('input',()=>{const pos=searchEl.selectionStart;renderAdminResults(r);$('resultSearch')?.focus();$('resultSearch')?.setSelectionRange(pos,pos)});
 r.querySelectorAll('.result-print').forEach(btn=>btn.addEventListener('click',()=>printStudentResult(btn.dataset.id,btn.dataset.term)));
}
function resultLevel(n){return n>=90?'ممتاز':n>=80?'جيد جداً':n>=70?'جيد':n>=60?'مقبول':'يحتاج إلى متابعة'}
function printStudentResult(id,term){
 const d=finalResultsCache,s=d.students.find(x=>x.id===id);if(!s)return;
 const subjectNames=new Map(d.subjects.map(x=>[x.id,x.name])),className=d.classes.find(x=>x.id===s.class_id)?.name||'—',grouped=new Map();
 d.grades.filter(g=>g.student_id===id&&g.term===term&&Number(g.max_score)>0).forEach(g=>{const k=g.subject_id||'unknown';if(!grouped.has(k))grouped.set(k,{score:0,max:0});const x=grouped.get(k);x.score+=Number(g.score)||0;x.max+=Number(g.max_score)||0});
 const rows=[...grouped.entries()].filter(([,x])=>x.max>0).map(([k,x])=>({name:subjectNames.get(k)||'مادة غير محددة',...x,pct:x.score/x.max*100}));
 if(!rows.length)return toast('لا توجد درجات مسجلة لهذه الطالبة في الفترة المختارة');
 const avg=rows.reduce((n,x)=>n+x.pct,0)/rows.length,w=window.open('','_blank');if(!w)return toast('اسمحي بفتح نافذة الطباعة للمتابعة');
 w.document.write('<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><title>كشف نتيجة — آفاق</title><style>body{font-family:Arial,sans-serif;padding:34px;color:#382b35;line-height:1.8}header{text-align:center;border-bottom:3px solid #c34d83;padding-bottom:16px}h1{color:#a91659;margin:0}h2{margin:8px 0;color:#7b3458}.meta{display:flex;justify-content:space-between;background:#fff3f8;padding:14px;border-radius:12px;margin:22px 0}table{width:100%;border-collapse:collapse;margin-top:18px}th,td{border:1px solid #eadbe3;padding:11px;text-align:right}th{background:#f9eaf1;color:#843657}.average{text-align:center;background:#fff3f8;border:1px solid #f0d4e1;border-radius:16px;padding:18px;margin-top:22px}.average strong{font-size:32px;color:#a91659}.foot{margin-top:48px;display:flex;justify-content:space-between}</style><body><header><h1>آفاق</h1><h2>كشف التحصيل الدراسي</h2><div>'+esc(term)+'</div></header><div class="meta"><span>اسم الطالبة: <b>'+esc(s.full_name)+'</b></span><span>الفصل: <b>'+esc(className)+'</b></span></div><table><thead><tr><th>المادة</th><th>الدرجة المحصلة</th><th>من</th><th>النسبة</th></tr></thead><tbody>'+rows.map(x=>'<tr><td>'+esc(x.name)+'</td><td>'+x.score.toFixed(2)+'</td><td>'+x.max.toFixed(2)+'</td><td>'+x.pct.toFixed(1)+'%</td></tr>').join('')+'</tbody></table><div class="average"><div>المعدل العام للفترة</div><strong>'+avg.toFixed(1)+'%</strong><div>التقدير الإرشادي: '+resultLevel(avg)+'</div></div><p style="font-size:12px;color:#806d7b">هذا الكشف يعرض حسابًا أوليًا للدرجات المسجلة، ولا يعد اعتمادًا رسميًا للنتيجة.</p><div class="foot"><span>توقيع الإدارة: ....................</span><span>الختم: ....................</span></div><scr'+'ipt>window.onload=()=>window.print()</scr'+'ipt></body></html>');
 w.document.close();
}

function adminGradeForm(){const o=window.gradeOpts||{students:[],teachers:[],subjects:[]};if(!o.students.length||!o.teachers.length||!o.subjects.length)return toast('يلزم وجود طالبة ومعلمة ومادة نشطة');const opts=(a,k,n)=>a.map(x=>'<option value="'+esc(x[k])+'">'+esc(x[n])+'</option>').join('');modal('إضافة درجة','<form id="agf"><div class="field"><label>الطالبة</label><select name="student_id" required>'+opts(o.students,'id','full_name')+'</select></div><div class="field"><label>المعلمة</label><select name="teacher_id" required>'+opts(o.teachers,'id','full_name')+'</select></div><div class="field"><label>المادة</label><select name="subject_id" required>'+opts(o.subjects,'id','name')+'</select></div><div class="field"><label>الفترة</label><select name="term"><option>الفترة الأولى</option><option>الفترة الثانية</option><option>الامتحان النهائي</option></select></div><div class="field"><label>اسم التقييم</label><input name="assessment_name" required maxlength="160"></div><div class="formgrid"><div class="field"><label>الدرجة</label><input name="score" type="number" min="0" step="0.01" required></div><div class="field"><label>من</label><input name="max_score" type="number" min="0.01" step="0.01" value="100" required></div></div><div class="field"><label>ملاحظات</label><textarea name="notes"></textarea></div><div class="modalactions"><button class="btn primary" type="submit">حفظ الدرجة</button><button class="btn soft" type="button" onclick="closeModal()">إلغاء</button></div></form>');$('agf').onsubmit=async e=>{e.preventDefault();const f=new FormData(e.currentTarget),score=Number(f.get('score')),max=Number(f.get('max_score'));if(score<0||max<=0||score>max)return toast('تحققي من الدرجة');const row={student_id:f.get('student_id'),teacher_id:f.get('teacher_id'),subject_id:f.get('subject_id'),term:f.get('term'),assessment_name:String(f.get('assessment_name')).trim(),score,max_score:max,notes:String(f.get('notes')).trim()||null};try{const {error}=await supabaseClient.from('grades').insert(row);if(error)throw error;closeModal();toast('تم حفظ الدرجة في قاعدة البيانات');await adminGradesView(document.getElementById('adminContent'))}catch(err){toast('تعذر حفظ الدرجة: '+(err.message||''))}}}
async function classesView(r){
 r.innerHTML=head('الفصول الدراسية','إدارة الفصول محفوظة مباشرة في قاعدة بيانات آفاق.','<button class="btn primary" onclick="classForm()">＋ إضافة فصل</button>')+'<div class="panel"><p class="muted">جارٍ تحميل الفصول من قاعدة البيانات...</p></div>';
 if(!supabaseClient){r.innerHTML=head('الفصول الدراسية','تعذر الاتصال بقاعدة البيانات.')+'<div class="panel error">خدمة قاعدة البيانات غير متاحة. حدّثي الصفحة وحاولي مجدداً.</div>';return}
 try{
  const {data,error}=await supabaseClient.from('school_classes').select('id,name,stage,academic_year,is_active,created_at').order('created_at',{ascending:false});
  if(error)throw error;
  classesCache=data||[];
  r.innerHTML=head('الفصول الدراسية','إدارة الفصول محفوظة مباشرة في قاعدة بيانات آفاق.','<button class="btn primary" onclick="classForm()">＋ إضافة فصل</button>')+'<div class="panel"><div class="tablewrap"><table class="data"><thead><tr><th>اسم الفصل</th><th>المرحلة</th><th>السنة الدراسية</th><th>الحالة</th><th>إجراءات</th></tr></thead><tbody>'+(classesCache.length?classesCache.map(c=>'<tr><td>'+esc(c.name)+'</td><td>'+esc(c.stage)+'</td><td>'+esc(c.academic_year)+'</td><td>'+(c.is_active?'<span class="badge">نشط</span>':'<span class="badge">موقوف</span>')+'</td><td><div class="actions"><button class="mini" onclick="classForm(\''+c.id+'\')">تعديل</button><button class="mini" onclick="toggleClass(\''+c.id+'\','+(!c.is_active)+')">'+(c.is_active?'إيقاف':'تفعيل')+'</button></div></td></tr>').join(''):'<tr><td colspan="5" class="empty">لا توجد فصول مسجلة. أضيفي أول فصل.</td></tr>')+'</tbody></table></div><p class="muted">يتم حفظ التغييرات في Supabase، وليس في تخزين المتصفح.</p></div>';
 }catch(err){r.innerHTML=head('الفصول الدراسية','تعذر تحميل البيانات.')+'<div class="panel"><p class="error">'+esc(err.message||'حدث خطأ أثناء الاتصال.')+'</p><p class="muted">تحققي من صلاحيات RLS لجدول school_classes وحاولي مجدداً.</p><button class="btn soft" onclick="classesView(document.getElementById(\'adminContent\'))">إعادة المحاولة</button></div>'}
}
function classForm(id=''){
 const c=classesCache.find(x=>x.id===id)||{};
 modal(id?'تعديل الفصل الدراسي':'إضافة فصل دراسي','<form id="classForm"><div class="field"><label>اسم الفصل</label><input name="name" required maxlength="120" value="'+esc(c.name||'')+'" placeholder="مثال: الأول الثانوي"></div><div class="field"><label>المرحلة الدراسية</label><input name="stage" required maxlength="120" value="'+esc(c.stage||'')+'" placeholder="مثال: المرحلة الثانوية"></div><div class="field"><label>السنة الدراسية</label><input name="academic_year" required maxlength="40" value="'+esc(c.academic_year||'')+'" placeholder="مثال: 2026-2027"></div><div class="modalactions"><button class="btn primary" type="submit">حفظ في قاعدة البيانات</button><button type="button" class="btn soft" onclick="closeModal()">إلغاء</button></div></form>');
 $('classForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget,submit=form.querySelector('button[type="submit"]'),fd=new FormData(form),payload={name:String(fd.get('name')).trim(),stage:String(fd.get('stage')).trim(),academic_year:String(fd.get('academic_year')).trim(),is_active:c.is_active===false?false:true};if(!payload.name||!payload.stage||!payload.academic_year)return toast('أكملي جميع بيانات الفصل');submit.disabled=true;submit.textContent='جارٍ الحفظ...';try{const result=id?await supabaseClient.from('school_classes').update(payload).eq('id',id):await supabaseClient.from('school_classes').insert(payload);if(result.error)throw result.error;closeModal();toast(id?'تم تحديث الفصل في قاعدة البيانات':'تمت إضافة الفصل إلى قاعدة البيانات');await classesView(document.getElementById('adminContent'))}catch(err){toast('لم يتم الحفظ: '+(err.message||'تحققي من الصلاحيات والاتصال'));submit.disabled=false;submit.textContent='حفظ في قاعدة البيانات'}}
}
async function toggleClass(id,active){if(!confirm(active?'تفعيل هذا الفصل؟':'إيقاف هذا الفصل؟'))return;try{const {error}=await supabaseClient.from('school_classes').update({is_active:active}).eq('id',id);if(error)throw error;toast(active?'تم تفعيل الفصل':'تم إيقاف الفصل');await classesView(document.getElementById('adminContent'))}catch(err){toast('تعذر تحديث حالة الفصل: '+(err.message||''))}}
async function studentsView(r){
 r.innerHTML=head('سجل الطالبات','إدارة بيانات الطالبات محفوظة مباشرة في قاعدة بيانات آفاق.','<button class="btn primary" onclick="studentForm()">＋ إضافة طالبة</button>')+'<div class="panel"><p class="muted">جارٍ تحميل الطالبات والفصول...</p></div>';
 if(!supabaseClient){r.innerHTML=head('سجل الطالبات','تعذر الاتصال بقاعدة البيانات.')+'<div class="panel error">خدمة قاعدة البيانات غير متاحة. حدّثي الصفحة وحاولي مجدداً.</div>';return}
 try{
  const [studentsResult,classesResult,accountsResult]=await Promise.all([
   supabaseClient.from('students').select('id,student_no,full_name,class_id,is_active,created_at').eq('is_active',true).order('created_at',{ascending:false}),
   supabaseClient.from('school_classes').select('id,name,stage,academic_year,is_active').eq('is_active',true).order('name'),
   supabaseClient.functions.invoke('parent-portal',{body:{action:'list_accounts'}})
  ]);
  if(studentsResult.error)throw studentsResult.error;
  if(classesResult.error)throw classesResult.error;
  classesCache=classesResult.data||[];
  const classNames=new Map(classesCache.map(x=>[x.id,x.name]));
  const parentAccounts=new Map((accountsResult.data?.accounts||[]).filter(x=>x.is_active).map(x=>[x.student_id,x]));
  db.students=(studentsResult.data||[]).map(s=>{const p=parentAccounts.get(s.id)||{};return {id:s.id,name:s.full_name,classId:s.class_id,className:classNames.get(s.class_id)||'فصل غير متاح',number:s.student_no||'',parentName:p.parent_name||'',parentPhone:p.phone||'',is_active:s.is_active}});
  r.innerHTML=head('سجل الطالبات','إدارة بيانات الطالبات محفوظة مباشرة في قاعدة بيانات آفاق.','<button class="btn primary" onclick="studentForm()">＋ إضافة طالبة</button>')+'<div class="panel"><div class="toolbar"><input id="sq" class="control" placeholder="بحث بالاسم..." oninput="filterStudents()"><select id="sc" class="control" onchange="filterStudents()"><option value="">كل الفصول</option>'+classesCache.map(x=>'<option value="'+esc(x.id)+'">'+esc(x.name)+'</option>').join('')+'</select></div><div class="tablewrap"><table class="data"><thead><tr><th>#</th><th>اسم الطالبة</th><th>الفصل</th><th>رقم القيد</th><th>وليّ الأمر / الهاتف</th><th>إجراءات</th></tr></thead><tbody id="studentRows"></tbody></table></div><p class="muted">تُحفظ بيانات الطالبات في Supabase. تعطيل السجل لا يحذف البيانات المرتبطة به.</p></div>';
  filterStudents();
 }catch(err){r.innerHTML=head('سجل الطالبات','تعذر تحميل البيانات.')+'<div class="panel"><p class="error">'+esc(err.message||'حدث خطأ أثناء الاتصال.')+'</p><p class="muted">تحققي من صلاحيات RLS والمنح لجدول students وجدول school_classes.</p><button class="btn soft" onclick="studentsView(document.getElementById(\'adminContent\'))">إعادة المحاولة</button></div>'}
}
function filterStudents(){const b=$('studentRows');if(!b)return;const q=($('sq').value||'').toLowerCase(),c=$('sc').value,list=db.students.filter(s=>s.name.toLowerCase().includes(q)&&(!c||s.classId===c));b.innerHTML=list.length?list.map((s,i)=>'<tr><td>'+(i+1)+'</td><td>'+esc(s.name)+'</td><td>'+esc(s.className)+'</td><td>'+esc(s.number||'—')+'</td><td>'+esc(s.parentName||'غير مسجل')+(s.parentPhone?'<small class="muted" style="display:block">'+esc(s.parentPhone)+'</small>':'')+'</td><td><div class="actions"><button class="mini" onclick="studentForm(\''+s.id+'\')">تعديل</button><button class="mini" onclick="createParentCode(\''+s.id+'\')">رمز ولي الأمر</button><button class="mini" onclick="revokeParentCode(\''+s.id+'\')">إلغاء الرمز</button><button class="mini del" onclick="deleteStudent(\''+s.id+'\')">تعطيل</button></div></td></tr>').join(''):'<tr><td colspan="6" class="empty">لا توجد طالبات نشطات؛ أضيفي أول سجل.</td></tr>'}
function modal(title,body){$('modal').innerHTML='<div class="modalbg" onclick="if(event.target===this)closeModal()"><section class="modalbox"><h2>'+title+'</h2>'+body+'</section></div>'}
function closeModal(){$('modal').innerHTML=''}
function studentForm(id=''){
 const s=db.students.find(x=>x.id===id)||{};
 if(!classesCache.length){toast('أضيفي فصلاً دراسياً نشطاً أولاً');return}
 const options=classesCache.map(c=>'<option value="'+esc(c.id)+'" '+(s.classId===c.id?'selected':'')+'>'+esc(c.name)+' — '+esc(c.stage)+'</option>').join('');
 modal(id?'تعديل بيانات طالبة':'إضافة طالبة','<form id="sf"><div class="field"><label>اسم الطالبة</label><input name="full_name" required maxlength="180" value="'+esc(s.name||'')+'"></div><div class="field"><label>الفصل الدراسي</label><select name="class_id" required><option value="">اختاري الفصل</option>'+options+'</select></div><div class="field"><label>رقم القيد (اختياري)</label><input name="student_no" maxlength="80" value="'+esc(s.number||'')+'"></div><p class="muted">تُراجع بيانات وليّ الأمر وتُعتمد من قسم طلبات أولياء الأمور قبل ربطها بسجل الطالبة.</p><div class="modalactions"><button class="btn primary" type="submit">حفظ في قاعدة البيانات</button><button type="button" class="btn soft" onclick="closeModal()">إلغاء</button></div></form>');
 $('sf').onsubmit=async e=>{
  e.preventDefault();const form=e.currentTarget,submit=form.querySelector('button[type="submit"]'),fd=new FormData(form);
  const payload={full_name:String(fd.get('full_name')).trim(),class_id:String(fd.get('class_id')),student_no:String(fd.get('student_no')).trim()||null,is_active:true};
  if(!payload.full_name||!payload.class_id)return toast('أكملي اسم الطالبة واختيار الفصل');
  submit.disabled=true;submit.textContent='جارٍ الحفظ...';
  try{
   const result=id?await supabaseClient.from('students').update({full_name:payload.full_name,class_id:payload.class_id,student_no:payload.student_no}).eq('id',id):await supabaseClient.from('students').insert(payload);
   if(result.error)throw result.error;
   closeModal();toast(id?'تم تحديث بيانات الطالبة في قاعدة البيانات':'تمت إضافة الطالبة إلى قاعدة البيانات');await studentsView(document.getElementById('adminContent'));
  }catch(err){toast('لم يتم الحفظ: '+(err.message||'تحققي من الصلاحيات والاتصال'));submit.disabled=false;submit.textContent='حفظ في قاعدة البيانات'}
 };
}
async function createParentCode(studentId){
 if(!supabaseClient)return toast('خدمة قاعدة البيانات غير متاحة.');
 if(!confirm('إنشاء رمز جديد لولي أمر هذه الطالبة؟ إذا كان لديها رمز سابق فسيُلغى ويُستبدل.'))return;
 try{
  const {data,error}=await supabaseClient.functions.invoke('parent-portal',{body:{action:'create',student_id:studentId}});
  if(error)throw error;
  if(!data?.code)throw new Error(data?.error||'تعذر إنشاء الرمز.');
  const code=data.code;
  modal('رمز ولي الأمر — يُعرض مرة واحدة','<div class="panel"><p>انسخي الرمز وسلّميه لولي الأمر بطريقة آمنة. لن يمكن عرضه مرة أخرى بعد إغلاق هذه النافذة.</p><div style="font-size:24px;font-weight:800;letter-spacing:3px;text-align:center;padding:18px;background:#f8edf3;border-radius:12px">'+esc(code)+'</div><div class="modalactions"><button class="btn primary" type="button" onclick="copyParentCode(\''+code+'\')">نسخ الرمز</button><button class="btn soft" type="button" onclick="closeModal()">إغلاق</button></div></div>');
 }catch(err){toast(err.message||'تعذر إنشاء رمز ولي الأمر.')}
}
async function copyParentCode(code){try{await navigator.clipboard.writeText(code);toast('تم نسخ الرمز')}catch(e){toast('حددي الرمز وانسخيه يدوياً')}}
async function revokeParentCode(studentId){
 if(!confirm('إلغاء رمز ولي الأمر؟ لن يتمكن من الدخول بهذا الرمز بعد الإلغاء.'))return;
 try{const {data,error}=await supabaseClient.functions.invoke('parent-portal',{body:{action:'revoke',student_id:studentId}});if(error)throw error;if(data?.success)toast('تم إلغاء الرمز');else throw new Error(data?.error||'تعذر إلغاء الرمز.')}
 catch(err){toast(err.message||'تعذر إلغاء الرمز.')}
}
async function deleteStudent(id){if(!confirm('تعطيل سجل الطالبة؟ لن تُحذف بياناتها المرتبطة.'))return;try{const {error}=await supabaseClient.from('students').update({is_active:false}).eq('id',id);if(error)throw error;toast('تم تعطيل سجل الطالبة');await studentsView(document.getElementById('adminContent'))}catch(err){toast('تعذر تعطيل السجل: '+(err.message||''))}}
let teachersCache=[];
async function teachersView(r){
 r.innerHTML=head('الكادر التعليمي','إدارة بيانات المعلمات وربطهن بالمواد والفصول من قاعدة بيانات آفاق.','<button class="btn soft" onclick="subjectForm()">＋ إضافة مادة</button> <button class="btn primary" onclick="teacherForm()">＋ إضافة معلمة</button>')+'<div class="panel"><p class="muted">جارٍ تحميل الكادر التعليمي...</p></div>';
 if(!supabaseClient){r.innerHTML=head('الكادر التعليمي','تعذر الاتصال بقاعدة البيانات.')+'<div class="panel error">خدمة قاعدة البيانات غير متاحة.</div>';return}
 try{
  const [tr,su,cl,ar]=await Promise.all([
   supabaseClient.from('teachers').select('id,profile_id,employee_no,full_name,subject_id,is_active,created_at').order('created_at',{ascending:false}),
   supabaseClient.from('subjects').select('id,name,is_active').eq('is_active',true).order('name'),
   supabaseClient.from('school_classes').select('id,name,stage,academic_year,is_active').eq('is_active',true).order('name'),
   supabaseClient.from('teacher_class_assignments').select('id,teacher_id,class_id,subject_id')
  ]);
  for(const x of [tr,su,cl,ar])if(x.error)throw x.error;
  teachersCache=tr.data||[];
  const subjects=su.data||[],classes=cl.data||[],assignments=ar.data||[];
  const sm=new Map(subjects.map(x=>[x.id,x.name])),cm=new Map(classes.map(x=>[x.id,x.name]));
  r.innerHTML=head('الكادر التعليمي','إدارة بيانات المعلمات وربطهن بالمواد والفصول من قاعدة بيانات آفاق.','<button class="btn soft" onclick="subjectForm()">＋ إضافة مادة</button> <button class="btn primary" onclick="teacherForm()">＋ إضافة معلمة</button>')+'<div class="panel"><div class="tablewrap"><table class="data"><thead><tr><th>المعلمة</th><th>رقم الموظفة</th><th>التخصص</th><th>الفصول المسندة</th><th>الحالة</th><th>إجراءات</th></tr></thead><tbody>'+(teachersCache.length?teachersCache.map(t=>{const aa=assignments.filter(a=>a.teacher_id===t.id);const cls=[...new Set(aa.map(a=>cm.get(a.class_id)).filter(Boolean))];return '<tr><td>'+esc(t.full_name)+'</td><td>'+esc(t.employee_no||'—')+'</td><td>'+esc(sm.get(t.subject_id)||'غير محدد')+'</td><td>'+esc(cls.join('، ')||'لم تُسند فصول')+'</td><td>'+(t.is_active?'<span class="badge">نشطة</span>':'<span class="badge">موقوفة</span>')+'</td><td><div class="actions"><button class="mini" onclick="teacherForm(\''+t.id+'\')">تعديل</button><button class="mini" onclick="issueTeacherCode(\''+t.id+'\')">إصدار رمز</button><button class="mini del" onclick="deleteTeacher(\''+t.id+'\')">'+(t.is_active?'إيقاف':'تفعيل')+'</button></div></td></tr>'}).join(''):'<tr><td colspan="6" class="empty">لا توجد معلمات مسجلات في قاعدة البيانات.</td></tr>')+'</tbody></table></div><p class="muted">تُحفظ بيانات الكادر والتكليفات في Supabase. ربط حسابات دخول المعلمات سيأتي في مرحلة مستقلة وآمنة.</p></div>';
  window.teacherSubjects=subjects;window.teacherClasses=classes;window.teacherAssignments=assignments;
 }catch(err){r.innerHTML=head('الكادر التعليمي','تعذر تحميل البيانات.')+'<div class="panel"><p class="error">'+esc(err.message||'حدث خطأ أثناء الاتصال.')+'</p><p class="muted">تحققي من سياسات RLS والمنح لجداول teachers وsubjects وteacher_class_assignments.</p><button class="btn soft" onclick="teachersView(document.getElementById(\'adminContent\'))">إعادة المحاولة</button></div>'}
}
async function issueTeacherCode(id){
 const t=teachersCache.find(x=>x.id===id);if(!t)return;
 if(!t.is_active)return toast('فعّلي المعلمة أولاً');
 if(!supabaseClient)return toast('قاعدة البيانات غير متصلة؛ حدّثي الصفحة ثم أعيدي تسجيل الدخول.');
 if(!confirm('إصدار رمز جديد للمعلمة '+t.full_name+'؟ سيُلغى أي رمز سابق.'))return;
 modal('إصدار رمز الدخول','<div class="panel"><p>جارٍ التحقق من صلاحية الإدارة وإصدار الرمز...</p></div>');
 try{
  const {data:sessionData,error:sessionError}=await supabaseClient.auth.getSession();
  if(sessionError)throw new Error('تعذر قراءة جلسة الإدارة: '+sessionError.message);
  const accessToken=sessionData?.session?.access_token;
  if(!accessToken)throw new Error('انتهت جلسة الإدارة أو لم تعد مسجلة. سجّلي الخروج ثم الدخول مجدداً.');
  const {data,error}=await supabaseClient.functions.invoke('teacher-portal',{
   body:{action:'issue',teacher_id:id},
   headers:{Authorization:'Bearer '+accessToken}
  });
  if(error){
   let detail=error.message||'تعذر الاتصال بالدالة.';
   try{
    if(error.context){
     const body=await error.context.json();
     if(body?.error)detail=body.error;
     else if(body)detail+=' — '+JSON.stringify(body);
    }
   }catch{}
   throw new Error(detail);
  }
  if(!data?.code){
   const keys=data&&typeof data==='object'?Object.keys(data).join(', '):String(data);
   throw new Error(data?.error||('استجابة الدالة لا تحتوي على رمز. الحقول المستلمة: '+(keys||'لا توجد بيانات')+'. أرسلي هذه الرسالة للمطور.'));
  }
  modal('رمز دخول المعلمة','<div class="panel"><p>هذا الرمز يظهر الآن مرة واحدة. انسخيه وسلّميه للمعلمة بطريقة آمنة.</p><div class="field"><input id="newTeacherCode" readonly value="'+esc(data.code)+'" style="font-size:22px;letter-spacing:2px;text-align:center"></div><div class="modalactions"><button class="btn primary" type="button" onclick="navigator.clipboard.writeText(document.getElementById(\'newTeacherCode\').value).then(()=>toast(\'تم نسخ الرمز\'))">نسخ الرمز</button><button class="btn soft" type="button" onclick="closeModal()">إغلاق</button></div></div>');
 }catch(err){
  modal('تعذر إصدار الرمز','<div class="panel"><p class="error">'+esc(err.message||'حدث خطأ غير معروف.')+'</p><p class="muted">إذا ظهر أن الدالة غير موجودة أو أن إعداد الخادم ناقص، فالدالة أو إعدادات Supabase لم تكتمل بعد.</p><div class="modalactions"><button class="btn primary" type="button" onclick="closeModal()">إغلاق</button></div></div>');
 }
}
async function subjectForm(){
 modal('إضافة مادة دراسية','<form id="subjectForm"><div class="field"><label>اسم المادة</label><input name="name" required maxlength="120" placeholder="مثال: الرياضيات"></div><div class="modalactions"><button class="btn primary" type="submit">حفظ المادة</button><button type="button" class="btn soft" onclick="closeModal()">إلغاء</button></div></form>');
 $('subjectForm').onsubmit=async e=>{
  e.preventDefault();const form=e.currentTarget,submit=form.querySelector('button[type="submit"]'),name=String(new FormData(form).get('name')).trim();
  if(!name)return toast('اكتبي اسم المادة');
  submit.disabled=true;submit.textContent='جارٍ الحفظ...';
  try{
   const {error}=await supabaseClient.from('subjects').insert({name,is_active:true});
   if(error)throw error;
   closeModal();toast('تمت إضافة المادة الدراسية');await teachersView(document.getElementById('adminContent'));
  }catch(err){toast('تعذر إضافة المادة: '+(err.message||'تحققي من الصلاحيات أو وجود المادة مسبقاً'));submit.disabled=false;submit.textContent='حفظ المادة'}
 };
}
async function teacherForm(id=''){
 const t=teachersCache.find(x=>x.id===id)||{};
 const subjects=window.teacherSubjects||[],classes=window.teacherClasses||[],assignments=window.teacherAssignments||[];
 if(!subjects.length){toast('أضيفي مادة دراسية نشطة أولاً من قاعدة البيانات');return}
 if(!classes.length){toast('أضيفي فصلاً دراسياً نشطاً أولاً');return}
 const chosen=assignments.filter(a=>a.teacher_id===id).map(a=>a.class_id);
 modal(id?'تعديل بيانات المعلمة':'إضافة معلمة','<form id="tf"><div class="field"><label>اسم المعلمة</label><input name="full_name" required maxlength="180" value="'+esc(t.full_name||'')+'"></div><div class="field"><label>رقم الموظفة (اختياري)</label><input name="employee_no" maxlength="80" value="'+esc(t.employee_no||'')+'"></div><div class="field"><label>التخصص</label><select name="subject_id" required><option value="">اختاري المادة</option>'+subjects.map(s=>'<option value="'+s.id+'" '+(t.subject_id===s.id?'selected':'')+'>'+esc(s.name)+'</option>').join('')+'</select></div><div class="field"><label>الفصول المسندة</label><div class="checklist">'+classes.map(c=>'<label class="attendance"><span>'+esc(c.name)+' — '+esc(c.stage)+'</span><input type="checkbox" name="class_ids" value="'+c.id+'" '+(chosen.includes(c.id)?'checked':'')+'></label>').join('')+'</div></div><p class="muted">بعد حفظ المعلمة وتكليفاتها، أصدري لها رمز الدخول من قائمة الكادر. يظهر الرمز مرة واحدة فقط.</p><div class="modalactions"><button class="btn primary" type="submit">حفظ في قاعدة البيانات</button><button type="button" class="btn soft" onclick="closeModal()">إلغاء</button></div></form>');
 $('tf').onsubmit=async e=>{
  e.preventDefault();const form=e.currentTarget,submit=form.querySelector('button[type="submit"]'),fd=new FormData(form),name=String(fd.get('full_name')).trim(),subjectId=String(fd.get('subject_id')),employeeNo=String(fd.get('employee_no')).trim()||null,classIds=fd.getAll('class_ids');
  if(!name||!subjectId)return toast('أكملي اسم المعلمة واختيار التخصص');
  submit.disabled=true;submit.textContent='جارٍ الحفظ...';
  try{
   let teacherId=id;
   if(id){const {error}=await supabaseClient.from('teachers').update({full_name:name,employee_no:employeeNo,subject_id:subjectId}).eq('id',id);if(error)throw error}
   else{const {data,error}=await supabaseClient.from('teachers').insert({full_name:name,employee_no:employeeNo,subject_id:subjectId,is_active:true}).select('id').single();if(error)throw error;teacherId=data.id}
   if(id){const {error}=await supabaseClient.from('teacher_class_assignments').delete().eq('teacher_id',teacherId);if(error)throw error}
   if(classIds.length){const rows=classIds.map(class_id=>({teacher_id:teacherId,class_id,subject_id:subjectId}));const {error}=await supabaseClient.from('teacher_class_assignments').insert(rows);if(error)throw error}
   closeModal();toast(id?'تم تحديث بيانات المعلمة وتكليفاتها':'تمت إضافة المعلمة وتكليفاتها');await teachersView(document.getElementById('adminContent'));
  }catch(err){toast('تعذر إكمال الحفظ: '+(err.message||'تحققي من الصلاحيات'));submit.disabled=false;submit.textContent='حفظ في قاعدة البيانات'}
 };
}
async function deleteTeacher(id){const t=teachersCache.find(x=>x.id===id);if(!t)return;const active=!t.is_active;if(!confirm(active?'تفعيل سجل هذه المعلمة؟':'إيقاف سجل هذه المعلمة؟'))return;try{const {error}=await supabaseClient.from('teachers').update({is_active:active}).eq('id',id);if(error)throw error;toast(active?'تم تفعيل المعلمة':'تم إيقاف المعلمة');await teachersView(document.getElementById('adminContent'))}catch(err){toast('تعذر تحديث حالة المعلمة: '+(err.message||''))}}
let attendanceStudentsCache=[],attendanceRecordsCache=[];
async function attendanceView(r){
 const d=today();
 r.innerHTML=head('الحضور والغياب','تُحمّل سجلات الحضور من قاعدة بيانات آفاق.')+'<div class="panel"><div class="toolbar"><label class="muted">التاريخ</label><input class="control" type="date" id="adate" value="'+d+'" onchange="attendanceDateChanged()"></div><div id="attendanceList"><p class="muted">جارٍ تحميل الطالبات وسجل الحضور...</p></div><button class="btn primary" id="saveAttendanceBtn" onclick="saveAttendance()">حفظ سجل الحضور</button> <button class="btn soft" onclick="print()">طباعة</button><div id="attSummary"></div></div>';
 if(!supabaseClient){$('attendanceList').innerHTML='<p class="error">خدمة قاعدة البيانات غير متاحة.</p>';return}
 try{
  const [studentsResult,recordsResult]=await Promise.all([
   supabaseClient.from('students').select('id,full_name,class_id,is_active').eq('is_active',true).order('full_name'),
   supabaseClient.from('attendance_records').select('id,student_id,attendance_date,status,notes,recorded_by').eq('attendance_date',d)
  ]);
  if(studentsResult.error)throw studentsResult.error;
  if(recordsResult.error)throw recordsResult.error;
  attendanceStudentsCache=studentsResult.data||[];
  attendanceRecordsCache=recordsResult.data||[];
  $('attendanceList').innerHTML=attendanceList(d,attendanceRecordsCache);
  $('attSummary').innerHTML=attendanceSummary(d,attendanceRecordsCache);
 }catch(err){$('attendanceList').innerHTML='<p class="error">تعذر تحميل الحضور: '+esc(err.message||'خطأ غير معروف')+'</p>'}
}

function attendanceList(d,records){return attendanceStudentsCache.length?attendanceStudentsCache.map(s=>{const row=records.find(x=>x.student_id===s.id);const absent=row?.status==='absent';return '<label class="attendance"><b>'+esc(s.full_name)+'</b><span><input type="checkbox" class="absent" value="'+s.id+'" '+(absent?'checked':'')+'> غائبة</span></label>'}).join(''):'<div class="empty">لا توجد طالبات نشطات. أضيفي سجلات الطالبات أولاً.</div>'}

function attendanceSummary(d,records){const total=attendanceStudentsCache.length,absent=attendanceStudentsCache.filter(s=>records.some(x=>x.student_id===s.id&&x.status==='absent')).length;return '<div class="stats">'+stat('الإجمالي',total)+stat('الحاضرات',total-absent)+stat('الغائبات',absent)+'</div><p class="muted">سجل '+esc(d)+' — البيانات من قاعدة البيانات.</p>'}

async function attendanceDateChanged(){const d=$('adate').value;if(!d)return;$('attendanceList').innerHTML='<p class="muted">جارٍ تحميل السجل...</p>';try{const {data,error}=await supabaseClient.from('attendance_records').select('id,student_id,attendance_date,status,notes,recorded_by').eq('attendance_date',d);if(error)throw error;attendanceRecordsCache=data||[];$('attendanceList').innerHTML=attendanceList(d,attendanceRecordsCache);$('attSummary').innerHTML=attendanceSummary(d,attendanceRecordsCache)}catch(err){$('attendanceList').innerHTML='<p class="error">تعذر تحميل السجل: '+esc(err.message||'')+'</p>'}}

async function saveAttendance(){
 const d=$('adate').value;if(!d)return toast('حددي التاريخ');
 const button=$('saveAttendanceBtn');if(button){button.disabled=true;button.textContent='جارٍ الحفظ...'}
 try{
  const {data:userData,error:userError}=await supabaseClient.auth.getUser();if(userError)throw userError;
  const userId=userData?.user?.id;if(!userId)throw new Error('انتهت جلسة الإدارة؛ سجّلي الدخول مجدداً.');
  const absentIds=new Set([...document.querySelectorAll('.absent:checked')].map(x=>x.value));
  const existingByStudent=new Map(attendanceRecordsCache.map(x=>[x.student_id,x]));
  const inserts=[],updates=[];
  for(const student of attendanceStudentsCache){
   const status=absentIds.has(student.id)?'absent':'present';
   const existing=existingByStudent.get(student.id);
   if(existing){if(existing.status!==status)updates.push(supabaseClient.from('attendance_records').update({status}).eq('id',existing.id))}
   else inserts.push({student_id:student.id,attendance_date:d,status,recorded_by:userId});
  }
  const allowedStatuses=new Set(['present','absent','late','excused']);
  const invalidStatuses=inserts.filter(x=>!allowedStatuses.has(x.status));
  if(invalidStatuses.length)throw new Error('قيمة حالة غير مسموحة قبل الإرسال: '+JSON.stringify(invalidStatuses.map(x=>x.status)));
  if(inserts.length){
   const {error}=await supabaseClient.from('attendance_records').insert(inserts).select('status');
   if(error)throw Object.assign(error,{attendanceStage:'INSERT',attendanceStatuses:inserts.map(x=>x.status)});
  }
  for(const request of updates){const {error}=await request;if(error)throw Object.assign(error,{attendanceStage:'UPDATE'})}
  const {data,error}=await supabaseClient.from('attendance_records').select('id,student_id,attendance_date,status,notes,recorded_by').eq('attendance_date',d);if(error)throw error;attendanceRecordsCache=data||[];
  $('attendanceList').innerHTML=attendanceList(d,attendanceRecordsCache);$('attSummary').innerHTML=attendanceSummary(d,attendanceRecordsCache);
  toast('تم حفظ سجل الحضور في قاعدة البيانات');
 }catch(err){
  const extra=[err.code?'رمز: '+err.code:'',err.attendanceStage?'العملية: '+err.attendanceStage:'',err.details?'تفاصيل: '+err.details:'',err.hint?'تلميح: '+err.hint:'',err.attendanceStatuses?'الحالات المرسلة: '+JSON.stringify(err.attendanceStatuses):''].filter(Boolean).join(' | ');
  toast('تعذر حفظ الحضور: '+(err.message||'خطأ غير معروف')+(extra?' | '+extra:''));
 }
 finally{if(button){button.disabled=false;button.textContent='حفظ سجل الحضور'}}
}

function summonsView(r){r.innerHTML=head('استدعاءات أولياء الأمور','إنشاء استدعاء محفوظ وقابل للطباعة.')+'<div class="panel"><form id="callForm"><div class="formgrid"><div class="field"><label>الطالبة</label><select name="studentId" required><option value="">اختاري الطالبة</option>'+db.students.map(s=>'<option value="'+s.id+'">'+esc(s.name)+'</option>').join('')+'</select></div><div class="field"><label>التاريخ</label><input type="date" name="date" value="'+today()+'" required></div><div class="field"><label>سبب الاستدعاء</label><select name="reason" required><option value="">اختاري السبب</option><option>الغياب المتكرر</option><option>متابعة المستوى الدراسي</option><option>ملاحظة سلوكية</option><option>متابعة الحالة التعليمية</option><option>أمر إداري آخر</option></select></div><div class="field"><label>وقت الحضور</label><input name="time" placeholder="مثال: 10:00 صباحاً"></div><div class="field wide"><label>ملاحظات</label><textarea name="notes"></textarea></div></div><button class="btn primary">حفظ الاستدعاء</button></form></div><div class="panel"><h2>السجل</h2>'+(db.summons.slice().reverse().map(x=>'<div class="report"><b>'+esc(studentName(x.studentId))+' — '+esc(x.reason)+'</b><p>'+esc(x.date)+' · '+esc(x.time||'')+'<br>'+esc(x.notes||'لا توجد ملاحظات')+'</p><button class="mini" onclick="printCall(\''+x.id+'\')">طباعة</button></div>').join('')||'<div class="empty">لا توجد استدعاءات محفوظة.</div>')+'</div>';if($('callForm'))$('callForm').onsubmit=e=>{e.preventDefault();const f=new FormData(e.currentTarget);db.summons.push({id:uid('c'),studentId:f.get('studentId'),date:f.get('date'),time:f.get('time'),reason:f.get('reason'),notes:f.get('notes')});save();adminView('summons');toast('تم حفظ الاستدعاء')}}
function studentName(id){return db.students.find(s=>s.id===id)?.name||'طالبة'}
function printCall(id){const x=db.summons.find(a=>a.id===id);if(!x)return;const w=window.open('','_blank');w.document.write('<html lang="ar" dir="rtl"><meta charset="utf-8"><body style="font-family:Arial;padding:40px;line-height:2"><center><h1>آفاق</h1><h2>استدعاء ولي أمر</h2></center><p>ولي أمر الطالبة: '+esc(studentName(x.studentId))+'</p><p>السبب: '+esc(x.reason)+'</p><p>التاريخ: '+esc(x.date)+' — '+esc(x.time||'')+'</p><p>ملاحظات: '+esc(x.notes||'لا توجد')+'</p><br><p>توقيع الإدارة: .....................　 ختم المدرسة: .....................</p><script>window.print()<\\/script></body></html>');w.document.close()}
function reportsView(r){const absent=db.attendance[today()]||[];r.innerHTML=head('التقارير العامة','ملخص السجلات المدرسية.')+'<div class="stats">'+stat('الطالبات',db.students.length)+stat('غياب اليوم',absent.length)+stat('الدرجات',db.grades.length)+stat('التقارير والتوصيات',db.reports.length+db.recommendations.length)+'</div><div class="panel"><h2>ملخص الحضور</h2>'+(Object.keys(db.attendance).sort().reverse().map(d=>'<div class="report"><b>'+d+'</b><p>غائبات: '+db.attendance[d].length+' — حاضرات: '+(db.students.length-db.attendance[d].length)+'</p></div>').join('')||'<div class="empty">لا توجد سجلات حضور بعد.</div>')+'</div><div class="panel"><h2>أحدث التقارير التعليمية</h2>'+(db.reports.slice().reverse().slice(0,10).map(x=>'<div class="report"><b>'+esc(studentName(x.studentId))+' · '+esc(x.subject)+'</b><p>'+esc(x.text)+'</p></div>').join('')||'<div class="empty">لا توجد تقارير بعد.</div>')+'</div><button class="btn soft" onclick="print()">طباعة التقرير</button>'}
function backupView(r){r.innerHTML=head('النسخ الاحتياطي','تصدير بيانات التجربة أو استعادة نسخة سابقة.')+'<div class="panel"><h2>تصدير نسخة احتياطية</h2><p class="muted">تنزيل جميع بيانات آفاق التجريبية في ملف JSON.</p><button class="btn primary" onclick="exportBackup()">تنزيل النسخة</button></div><div class="panel"><h2>استعادة نسخة</h2><div class="field"><input id="backupFile" type="file" accept=".json,application/json"></div><button class="btn soft" onclick="importBackup()">استعادة البيانات</button></div><div class="dangerbox"><b>إعادة ضبط البيانات</b><p class="muted">يحذف كل السجلات من هذا المتصفح.</p><button class="btn soft" onclick="resetAll()">مسح بيانات التجربة</button></div>'}
function exportBackup(){const a=document.createElement('a'),u=URL.createObjectURL(new Blob([JSON.stringify(db,null,2)],{type:'application/json'}));a.href=u;a.download='afaq-backup-'+today()+'.json';a.click();URL.revokeObjectURL(u)}
function importBackup(){const f=$('backupFile').files[0];if(!f)return toast('اختاري ملف النسخة أولاً');const rd=new FileReader();rd.onload=()=>{try{const x=JSON.parse(rd.result);if(!Array.isArray(x.students)||!Array.isArray(x.teachers))throw Error();db={...fresh(),...x};save();adminView('overview');toast('تمت استعادة النسخة')}catch(e){toast('الملف غير صالح')}};rd.readAsText(f)}
function resetAll(){if(!confirm('تأكيد حذف جميع بيانات التجربة؟'))return;db=fresh();save();adminView('overview');toast('تمت إعادة ضبط البيانات')}
async function teacherView(v){
 if(!teacher)return logout();
 navActive('#teacher [data-tview]','data-tview',v);
 const r=$('teacherContent'),mine=Array.isArray(teacher.students)?teacher.students:[];
 if(v==='overview'){
  r.innerHTML=head('مرحباً بكِ في آفاق','المادة: '+esc(teacher.subject||'غير محددة'))+
   '<div class="stats">'+stat('الطالبات المكلفات',mine.length)+stat('الفصول',new Set(mine.map(x=>x.className)).size)+'</div>'+
   '<div class="panel"><h2>فصولك وطالباتك</h2>'+(mine.length?'<div class="tablewrap"><table class="data"><thead><tr><th>الطالبة</th><th>الفصل</th></tr></thead><tbody>'+mine.map(x=>'<tr><td>'+esc(x.name)+'</td><td>'+esc(x.className)+'</td></tr>').join('')+'</tbody></table></div>':'<div class="empty">لا توجد طالبات ضمن التكليفات الحالية.</div>')+'</div>';
  return;
 }
 if(v==='grades'){
  r.innerHTML=head('إدخال الدرجات','المادة: '+esc(teacher.subject||'غير محددة'))+
   '<div class="panel"><form id="gradeForm"><div class="formgrid"><div class="field"><label>الطالبة</label><select name="studentId" required><option value="">اختاري الطالبة</option>'+mine.map(x=>'<option value="'+x.id+'">'+esc(x.name)+'</option>').join('')+'</select></div><div class="field"><label>الفترة</label><select name="term"><option>الفترة الأولى</option><option>الفترة الثانية</option><option>الامتحان النهائي</option></select></div><div class="field"><label>الدرجة</label><input name="score" type="number" min="0" required></div><div class="field"><label>من</label><input name="max" type="number" min="1" value="100" required></div></div><button class="btn primary" type="submit">حفظ الدرجة</button></form></div><div class="panel"><h2>الدرجات المسجلة</h2><div id="teacherGradeRows" class="muted">جارٍ تحميل الدرجات...</div></div>';
  const list=$('teacherGradeRows');
  try{
   const {data,error}=await supabaseClient.functions.invoke('teacher-portal',{body:{action:'list_grades',name:teacher.name,code:teacher.code}});
   if(error)throw error;
   if(!data?.success)throw new Error(data?.error||'تعذر تحميل الدرجات');
   const studentNames=new Map(mine.map(x=>[x.id,x.name]));
   const grades=Array.isArray(data.grades)?data.grades:[];
   list.innerHTML=grades.length?'<div class="tablewrap"><table class="data"><thead><tr><th>الطالبة</th><th>الفترة</th><th>التقييم</th><th>الدرجة</th></tr></thead><tbody>'+grades.map(g=>'<tr><td>'+esc(studentNames.get(g.student_id)||'—')+'</td><td>'+esc(g.term||'—')+'</td><td>'+esc(g.assessment_name||'—')+'</td><td>'+esc(g.score)+' / '+esc(g.max_score)+'</td></tr>').join('')+'</tbody></table></div>':'<div class="empty">لا توجد درجات مسجلة بعد.</div>';
  }catch(err){list.innerHTML='<span class="error">تعذر تحميل الدرجات: '+esc(err.message||'')+'</span>'}
  if($('gradeForm'))$('gradeForm').onsubmit=async e=>{
   e.preventDefault();const form=e.currentTarget,f=new FormData(form),score=Number(f.get('score')),max=Number(f.get('max'));
   if(score<0||max<=0||score>max)return toast('تحققي من الدرجة');
   const submit=form.querySelector('button[type="submit"]');submit.disabled=true;submit.textContent='جارٍ الحفظ...';
   try{
    const {data,error}=await supabaseClient.functions.invoke('teacher-portal',{body:{action:'save_grade',name:teacher.name,code:teacher.code,student_id:f.get('studentId'),subject_id:teacher.subjectId,term:f.get('term'),assessment_name:'تقييم المعلمة',score,max_score:max}});
    if(error)throw error;if(!data?.success)throw new Error(data?.error||'تعذر حفظ الدرجة');
    toast('تم حفظ الدرجة في قاعدة البيانات');await teacherView('grades');
   }catch(err){toast(err.message||'تعذر حفظ الدرجة')}
   finally{submit.disabled=false;submit.textContent='حفظ الدرجة'}
  };
  return;
 }
 if(v==='reports'||v==='recommendations'){
  const isR=v==='reports',key=isR?'reports':'recommendations',title=isR?'تقارير الطالبات':'التوصيات التعليمية';
  r.innerHTML=head(title,isR?'اكتبي تقريراً تعليمياً واضحاً.':'أضيفي توصية عملية لدعم الطالبة.')+'<div class="panel"><form id="noteForm"><div class="field"><label>الطالبة</label><select name="studentId" required><option value="">اختاري الطالبة</option>'+mine.map(x=>'<option value="'+x.id+'">'+esc(x.name)+'</option>').join('')+'</select></div>'+(isR?'<div class="field"><label>عنوان التقرير</label><input name="subject" required></div>':'')+'<div class="field"><label>'+(isR?'التقرير':'التوصية')+'</label><textarea name="text" required></textarea></div><button class="btn primary">حفظ</button></form></div><div class="panel"><h2>السجلات السابقة</h2><p class="muted">التقارير والتوصيات ما زالت محلية، وسيتم ربطها بقاعدة البيانات بعد تجهيز جداولها وصلاحياتها.</p></div>';
  if($('noteForm'))$('noteForm').onsubmit=e=>{e.preventDefault();toast('لم يُفعّل الحفظ بعد؛ التقارير والتوصيات تحتاج ربطاً آمناً بقاعدة البيانات.')};
 }
}
function gradeRows(list){return list.length?'<div class="tablewrap"><table class="data"><thead><tr><th>الطالبة</th><th>الفترة</th><th>الدرجة</th><th>المادة</th><th>التاريخ</th></tr></thead><tbody>'+list.slice().reverse().map(g=>'<tr><td>'+esc(studentName(g.studentId))+'</td><td>'+esc(g.term)+'</td><td>'+g.score+' / '+g.max+(g.demo?' <span class="badge">تجريبي</span>':'')+'</td><td>'+esc(g.subject)+'</td><td>'+g.date+'</td></tr>').join('')+'</tbody></table></div>':'<div class="empty">لا توجد درجات مسجلة بعد.</div>'}
function renderParent(){const s=parent;if(!s)return;const studentGrades=db.grades.filter(g=>g.studentId===s.id),studentReports=db.reports.filter(x=>x.studentId===s.id),studentTips=db.recommendations.filter(x=>x.studentId===s.id),studentCalls=db.summons.filter(x=>x.studentId===s.id),attendanceDays=Object.entries(db.attendance),absentCount=attendanceDays.filter(([d,a])=>a.includes(s.id)).length,average=studentGrades.length?Math.round(studentGrades.reduce((n,g)=>n+(Number(g.score)/Number(g.max||100)*100),0)/studentGrades.length):'—';$('parentTitle').textContent='مرحباً بولي أمر '+s.name;$('parentContent').innerHTML='<div class="panel"><div class="viewhead"><div><h2>ملف الطالبة</h2><p>'+esc(s.className)+' · رقم القيد: '+esc(s.number||'—')+'</p></div><span class="badge">بوابة متابعة الأسرة</span></div><div class="stats">'+stat('عدد الدرجات',studentGrades.length)+stat('متوسط الدرجات',average==='—'?'—':average+'%')+stat('أيام الغياب',absentCount)+stat('التوصيات',studentTips.length)+'</div></div><div class="panel"><h2>الدرجات والتحصيل</h2>'+gradeRows(studentGrades)+'</div><div class="panel"><h2>الحضور والغياب</h2>'+(Object.entries(db.attendance).sort((a,b)=>b[0].localeCompare(a[0])).map(([d,a])=>'<div class="report"><b>'+d+'</b><p>'+(a.includes(s.id)?'<span style="color:#bd596b">غياب مسجل</span>':'<span style="color:#548b69">حضور</span>')+'</p></div>').join('')||'<div class="empty">لا توجد سجلات حضور بعد.</div>')+'</div><div class="panel"><h2>تقارير المعلمات</h2>'+(studentReports.slice().reverse().map(x=>'<div class="report"><b>'+esc(x.subject)+'</b><p>'+esc(x.text)+'</p><small class="muted">'+x.date+'</small></div>').join('')||'<div class="empty">لا توجد تقارير.</div>')+'</div><div class="panel"><h2>التوصيات</h2>'+(studentTips.slice().reverse().map(x=>'<div class="report"><p>'+esc(x.text)+'</p><small class="muted">'+x.date+'</small></div>').join('')||'<div class="empty">لا توجد توصيات.</div>')+'</div><div class="panel"><h2>استدعاءات الأسرة</h2>'+(studentCalls.slice().reverse().map(x=>'<div class="report"><b>'+esc(x.reason)+'</b><p>'+esc(x.date)+' · '+esc(x.time||'')+'<br>'+esc(x.notes||'')+'</p></div>').join('')||'<div class="empty">لا توجد استدعاءات.</div>')+'</div>'}
function renderParentRemote(data){
 const st=data.student||{},grades=Array.isArray(data.grades)?data.grades:[];
 const valid=grades.filter(g=>Number(g.max_score)>0&&Number.isFinite(Number(g.score)));
 const totalScore=valid.reduce((n,g)=>n+Number(g.score),0);
 const totalMax=valid.reduce((n,g)=>n+Number(g.max_score),0);
 const average=totalMax>0?totalScore/totalMax*100:null;
 const level=average===null?'بانتظار تسجيل الدرجات':resultLevel(average);
 const rows=grades.map(g=>'<tr><td>'+esc(g.subject||'—')+'</td><td>'+esc(g.term||'—')+'</td><td>'+esc(g.assessment_name||'—')+'</td><td>'+esc(g.score)+' / '+esc(g.max_score)+'</td></tr>').join('');
 const encouragement='ولي الأمر الكريم، إن نجاح ابنتك ثمرة جهدٍ مشترك، وإن كانت الدرجات تقيس جانبًا من التحصيل، فإن التشجيع والاحتواء يصنعان في نفسها ثقةً تمتد إلى المستقبل. فكونوا لها سندًا عند التعثر، وشركاء في فرحتها عند النجاح؛ فالكلمة الطيبة منكم قد تكون بداية إنجاز عظيم.';
 const averageText=average===null?'—':average.toFixed(1)+'%';
 $('parentTitle').textContent='مرحباً بولي أمر '+(st.full_name||'الطالبة');
 $('parentContent').innerHTML=
 '<section class="result-hero" style="margin-bottom:18px"><div><span>✦ ثمرة الاجتهاد</span><h2>كل خطوةٍ جادة تقرّب من النجاح</h2><p>متابعة الطالبة تبدأ بالاهتمام، ويزهر أثرها بالتشجيع والمساندة.</p></div><div class="result-hero-mark">✧</div></section>'+
 '<div class="panel"><div class="viewhead"><div><h2>ملف الطالبة</h2><p>'+esc(st.class_name||'الفصل غير محدد')+'</p></div><span class="badge">بوابة متابعة الأسرة</span></div>'+
 '<div class="stats">'+stat('عدد الدرجات',grades.length)+stat('المعدل المسجل',averageText)+stat('المستوى',level)+'</div>'+
 '<div style="margin-top:18px;padding:20px;border-radius:16px;background:linear-gradient(135deg,#fbf0f5,#f5f1fa);text-align:center"><div style="font-size:13px;color:#79536a">ملخص التحصيل في الدرجات المسجلة</div><div style="font-size:clamp(30px,6vw,44px);font-weight:800;color:#713653;margin:7px 0">'+averageText+'</div><div style="color:#79536a;font-weight:700">'+esc(level)+'</div></div>'+
 '<p class="muted" style="margin-top:12px">هذا متوسط حسابي للدرجات المسجلة حاليًا، وليس اعتمادًا رسميًا للنتيجة النهائية أو المعدل السنوي.</p></div>'+
 '<div class="panel"><h2>رسالة إلى ولي الأمر</h2><div style="border-right:4px solid #c34d83;padding:12px 16px;background:#fff9fc;border-radius:10px;line-height:2;color:#594451">'+encouragement+'</div><p style="margin-top:12px;color:#713653;font-weight:700">شكرًا لأنكم جزءٌ من رحلة نجاحها؛ فالدعم الأسري يصنع فرقًا.</p></div>'+
 '<div class="panel"><h2>الدرجات والتحصيل</h2>'+(grades.length?'<div class="tablewrap"><table class="data"><thead><tr><th>المادة</th><th>الفترة</th><th>التقييم</th><th>الدرجة</th></tr></thead><tbody>'+rows+'</tbody></table></div>':'<div class="empty">لا توجد درجات مسجلة حتى الآن.</div>')+'</div>'+
 '<section class="panel parent-finance-intro"><div style="text-align:center;max-width:850px;margin:auto"><div class="eyebrow">الحساب المالي للطالبة</div><h2 style="color:#245b87;line-height:2">﴿إِنَّ اللَّهَ يَأْمُرُكُمْ أَن تُؤَدُّوا الْأَمَانَاتِ إِلَىٰ أَهْلِهَا وَإِذَا حَكَمْتُم بَيْنَ النَّاسِ أَنْ تَحْكُمُوا بِالْعَدْلِ﴾</h2><p class="muted">[النساء: 58]</p><p style="font-weight:700;color:#245b87">تلاوة عطرة للآية الكريمة</p><audio controls preload="none" style="width:min(100%,420px)"><source src="https://everyayah.com/data/Alafasy_128kbps/004058.mp3" type="audio/mpeg">المتصفح لا يدعم تشغيل الصوت.</audio><div style="margin-top:16px"><button class="btn primary" type="button" onclick="parentFinanceDetails()">عرض التفاصيل المالية</button></div></div><div id="parentFinanceDetails" hidden style="margin-top:22px"><div class="stats">'+
 stat('إجمالي الرسوم',data.finance?Number(data.finance.annual_amount||0).toLocaleString('ar-LY')+' د.ل':'لم تُسجل بعد')+
 stat('المبلغ المدفوع',data.finance?Number(data.finance.paid_amount||0).toLocaleString('ar-LY')+' د.ل':'—')+
 stat('المبلغ المتبقي',data.finance?Math.max(0,Number(data.finance.annual_amount||0)-Number(data.finance.paid_amount||0)).toLocaleString('ar-LY')+' د.ل':'—')+
 '</div>'+(data.finance?'<p class="muted" style="text-align:center">تُحدّث هذه البيانات من الإدارة المدرسية.</p>':'<div class="empty">لم تُدخل الإدارة البيانات المالية للطالبة بعد.</div>')+'<h3 style="margin-top:18px">سجل الدفعات</h3>'+((data.finance_payments||[]).length?'<div class="tablewrap"><table class="data"><thead><tr><th>رقم الإيصال</th><th>التاريخ</th><th>المبلغ</th><th>طريقة الدفع</th></tr></thead><tbody>'+data.finance_payments.map(p=>'<tr><td>'+esc(p.receipt_number||'—')+'</td><td>'+esc(p.payment_date||'—')+'</td><td>'+Number(p.amount||0).toLocaleString('ar-LY')+' د.ل</td><td>'+esc(p.payment_method||'—')+'</td></tr>').join('')+'</tbody></table></div>':'<p class="muted">لا توجد دفعات مسجلة حتى الآن.</p>')+'<div style="margin-top:18px;padding:16px;border-radius:14px;background:#f1f7fb;line-height:2;color:#244b69"><b>رسالة المدرسة إلى ولي الأمر</b><p>نشكر لكم ثقتكم وتعاونكم، فمساهمتكم في سداد الرسوم تعين المدرسة على مواصلة رسالتها التعليمية وتوفير بيئة أفضل لبناتنا الطالبات. نسأل الله أن يبارك لكم في أبنائكم وأن يجعل هذا التعاون في ميزان حسناتكم.</p></div></div></section>'+
 '<p class="muted">تعرض هذه البوابة بيانات الطالبة المرتبطة برمز ولي الأمر الحالي فقط.</p>';
}
function ensureDemoData(){
 if(db.students.length)return;
 const names=['سارة محمد','مريم علي','رُبى خالد','جنى أحمد','لينا سالم','آية محمود','نور يوسف','رزان فتحي'];
 db.students=names.map((name,i)=>({id:'demo_s'+(i+1),name,className:'الثالث العلمي',number:'D-'+String(i+1).padStart(3,'0'),parentCode:'DEMO-'+String(i+1).padStart(3,'0'),demo:true}));
 db.grades=db.students.flatMap((st,i)=>db.teachers.map((t,k)=>({id:'demo_g'+i+'_'+k,studentId:st.id,teacherId:t.id,subject:t.subject,term:'الفترة الأولى',score:Math.min(100,65+((i*7+k*5)%34)),max:100,date:today(),demo:true})));
 db.reports=db.students.slice(0,6).map((st,i)=>({id:'demo_r'+i,studentId:st.id,teacherId:db.teachers[i].id,subject:'متابعة المستوى الدراسي',text:['تُظهر الطالبة تفاعلاً جيداً وتحتاج إلى مواصلة التدريب.','مستوى جيد مع تحسن ملحوظ في أداء الواجبات.','يُنصح بمراجعة الدروس السابقة بانتظام.','مشاركة إيجابية داخل الصف مع فرصة لتعزيز الدقة.','تحتاج إلى تنظيم وقت المذاكرة ومتابعة التمارين.','أداء مشجع مع أهمية الاستمرار في المراجعة.'][i],date:today(),demo:true}));
 db.recommendations=db.students.slice(0,6).map((st,i)=>({id:'demo_n'+i,studentId:st.id,teacherId:db.teachers[i].id,text:['الاستمرار في حل تدريبات قصيرة بعد كل درس.','تخصيص وقت أسبوعي للمراجعة وحل الأسئلة.','المشاركة في الأنشطة الصفية لتعزيز الثقة.','التركيز على تنظيم خطوات الحل.','قراءة التعليمات جيداً قبل الإجابة.','المحافظة على مستوى الاجتهاد الحالي.'][i],date:today(),demo:true}));
 db.attendance[today()]=['demo_s3'];
 db.summons=[{id:'demo_c1',studentId:'demo_s3',date:today(),time:'10:00 صباحاً',reason:'متابعة المستوى الدراسي',notes:'استدعاء تجريبي للعرض فقط.',demo:true}];
 save();
}
document.addEventListener('DOMContentLoaded',()=>{if(!$('saveState'))return;if(localStorage.getItem(KEY))$('saveState').textContent='✓ الحفظ المحلي جاهز'});

let afaqInstallPrompt=null;
const afaqInstallButton=()=>document.getElementById('installAfaq');
const afaqIsInstalled=()=>window.matchMedia('(display-mode: standalone)').matches||window.navigator.standalone===true;
window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();afaqInstallPrompt=event;});
window.addEventListener('appinstalled',()=>{afaqInstallPrompt=null;const button=afaqInstallButton();if(button)button.hidden=true;toast('تم تثبيت آفاق بنجاح');});
document.addEventListener('DOMContentLoaded',()=>{
 const button=afaqInstallButton();if(!button)return;
 if(afaqIsInstalled()){button.hidden=true;return;}
 button.addEventListener('click',async()=>{
  if(afaqInstallPrompt){
   const promptEvent=afaqInstallPrompt;afaqInstallPrompt=null;
   promptEvent.prompt();
   const choice=await promptEvent.userChoice;
   if(choice&&choice.outcome==='accepted')button.hidden=true;
   return;
  }
  const isIOS=/iphone|ipad|ipod/i.test(navigator.userAgent);
  if(isIOS){toast('لتثبيت آفاق: اضغطي مشاركة في Safari، ثم «إضافة إلى الشاشة الرئيسية».');return;}
  toast('لتثبيت آفاق: افتحي قائمة Chrome ⋮ ثم اختاري «تثبيت آفاق» أو «إنشاء اختصار» ثم «فتح كنافذة».');
 });
});

function parentFinanceDetails(){const panel=$('parentFinanceDetails');if(panel){panel.hidden=false;panel.scrollIntoView({behavior:'smooth',block:'nearest'});}}
