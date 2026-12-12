
// ==================================
// بيانات تجريبية لمَدار
// ==================================

const adminUsername = "admin";
const adminPassword = "1234";

const teachers = [
    { name: "فوزية عريبي", subject: "الدراسات اللغوية والدراسات الأدبية", code: "1001" },
    { name: "هاجر النسر", subject: "رياضيات", code: "1002" },
    { name: "حنين الأحرش", subject: "تقنية معلومات", code: "1003" },
    { name: "وصال الأحرش", subject: "إنجليزي", code: "1004" },
    { name: "أمينة الزويك", subject: "الفيزياء والميكانيكا", code: "1005" },
    { name: "خديجة الوافي", subject: "القرآن الكريم", code: "1006" },
    { name: "نسرين كوديخة", subject: "التربية الإسلامية", code: "1007" },
    { name: "ليلى الحنيش", subject: "كيمياء", code: "1008" },
    { name: "نعيمة بالقائد", subject: "كيمياء", code: "1009" },
    { name: "ليلى المهلهل", subject: "إحصاء", code: "1010" }
];

const students = Array.from(
    { length: 15 },
    (_, index) => ({
        name: `طالبة ${index + 1}`,
        absent: false
    })
);

let currentTeacher = null;


// ==================================
// التنقل بين الصفحات
// ==================================

function hideAll() {
    document.querySelectorAll(".page").forEach(page => {
        page.classList.add("hidden");
        page.classList.remove("active");
    });
}

function openPage(id) {
    hideAll();

    const page = document.getElementById(id);

    if (page) {
        page.classList.remove("hidden");
        page.classList.add("active");
        window.scrollTo(0, 0);
    }
}

function openPortal() {
    openPage("portalPage");
}

function goHome() {
    openPage("homePage");
}

function backToPortal() {
    openPage("portalPage");
}

function logout() {
    currentTeacher = null;
    openPage("portalPage");
}


// ==================================
// اختيار الحساب
// ==================================

function showLogin(type) {
    const pages = {
        admin: "adminLogin",
        teacher: "teacherLogin",
        parent: "parentLogin"
    };

    if (pages[type]) {
        openPage(pages[type]);
    }
}


// ==================================
// دخول الإدارة
// ==================================

function adminLoginNow() {
    const name = document.getElementById("adminName").value.trim();
    const password = document.getElementById("adminPassword").value;
    const error = document.getElementById("adminError");

    if (name === adminUsername && password === adminPassword) {
        error.textContent = "";
        openPage("adminDashboard");
    } else {
        error.textContent = "بيانات الدخول غير صحيحة. تحققي منها وحاولي مجدداً.";
    }
}


// ==================================
// دخول المعلمة
// ==================================

function teacherLoginNow() {
    const name = document.getElementById("teacherName").value.trim();
    const password = document.getElementById("teacherPassword").value;
    const error = document.getElementById("teacherError");

    const teacher = teachers.find(item =>
        item.name === name && item.code === password
    );

    if (teacher) {
        currentTeacher = teacher;

        error.textContent = "";

        document.getElementById("teacherWelcome").textContent =
            `أهلاً بكِ أستاذة ${teacher.name}`;

        openPage("teacherDashboard");
    } else {
        error.textContent = "الاسم أو رمز الدخول غير صحيح.";
    }
}


// ==================================
// دخول ولي الأمر
// ==================================

function parentLoginNow() {
    const error = document.getElementById("parentError");

    error.textContent =
        "بوابة ولي الأمر قيد التجهيز، وسيتم ربطها برموز مدرسية آمنة في المرحلة القادمة.";
}


// ==================================
// أقسام لوحة التحكم
// ==================================
function showSection(sectionId) {

    document.querySelectorAll(".content-section").forEach(section => {
        section.classList.add("hidden");
    });

    const selected = document.getElementById(sectionId);

    if (selected) {
        selected.classList.remove("hidden");
        selected.scrollIntoView({
            behavior: "smooth",
            block: "start"
        });
    }
}

// ==================================
// نظام الحضور والغياب
// ==================================

function renderAttendance() {
    const list = document.getElementById("attendanceList");

    if (!list) return;

    list.innerHTML = "";

    students.forEach((student, index) => {
        const row = document.createElement("div");
        row.className = "attendance-row";

        const name = document.createElement("strong");
        name.textContent = student.name;

        const label = document.createElement("label");
        label.className = "absence-label";

        const checkbox = document.createElement("input");
        checkbox.type = "checkbox";
        checkbox.checked = student.absent;

        checkbox.addEventListener("change", function () {
            student.absent = checkbox.checked;
            updateAttendanceCounts();
        });

        const text = document.createElement("span");
        text.textContent = "غياب";

        label.appendChild(checkbox);
        label.appendChild(text);

        row.appendChild(name);
        row.appendChild(label);

        list.appendChild(row);
    });

    updateAttendanceCounts();
}

function updateAttendanceCounts() {
    const absent = students.filter(student => student.absent).length;
    const present = students.length - absent;

    document.getElementById("totalStudents").textContent = students.length;
    document.getElementById("presentCount").textContent = present;
    document.getElementById("absentCount").textContent = absent;
}

function saveAttendance() {
    const date = document.getElementById("attendanceDate").value;
    const message = document.getElementById("attendanceMessage");

    if (!date) {
        message.textContent = "يرجى تحديد تاريخ الحضور أولاً.";
        return;
    }

    const absentStudents = students
        .filter(student => student.absent)
        .map(student => student.name);

    message.textContent =
        `تم تجهيز سجل تجريبي بتاريخ ${date}. عدد الغائبات: ${absentStudents.length}.`;

    console.log("سجل الحضور التجريبي:", {
        date: date,
        absentStudents: absentStudents
    });
}

// تجهيز السجل عند فتح الصفحة
const attendanceButton = document.querySelector(
    '[onclick="showSection(\'attendanceSection\')"]'
);

if (attendanceButton) {
    attendanceButton.addEventListener("click", renderAttendance);
}

function prepareSummons() {
    const select = document.getElementById("summonsStudent");

    if (!select) return;

    select.innerHTML = '<option value="">اختاري الطالبة</option>';

    students.forEach(student => {
        const option = document.createElement("option");
        option.value = student.name;
        option.textContent = student.name;
        select.appendChild(option);
    });
}

function createSummons() {
    const student = document.getElementById("summonsStudent").value;
    const reason = document.getElementById("summonsReason").value;
    const date = document.getElementById("summonsDate").value;
    const notes = document.getElementById("summonsNotes").value.trim();

    const message = document.getElementById("summonsMessage");
    const preview = document.getElementById("summonsPreview");

    if (!student || !reason || !date) {
        message.textContent = "يرجى اختيار الطالبة والسبب والتاريخ.";
        preview.classList.add("hidden");
        return;
    }

    document.getElementById("previewStudent").textContent =
        "ولي أمر الطالبة: " + student;

    document.getElementById("previewReason").textContent =
        "سبب الاستدعاء: " + reason;

    document.getElementById("previewDate").textContent =
        "نرجو الحضور بتاريخ: " + date;

    document.getElementById("previewNotes").textContent =
        "ملاحظات: " + (notes || "لا توجد ملاحظات إضافية");

    preview.classList.remove("hidden");
    message.textContent = "تم إنشاء معاينة الاستدعاء بنجاح.";
}

function showSection(sectionId) {
    document.querySelectorAll(".content-section").forEach(section => {
        section.classList.add("hidden");
    });

    const selected = document.getElementById(sectionId);

    if (selected) {
        selected.classList.remove("hidden");

        if (sectionId === "summonsSection") {
            prepareSummons();
        }

        if (sectionId === "attendanceSection") {
            renderAttendance();
        }

        selected.scrollIntoView({
            behavior: "smooth",
            block: "start"
        });
    }
}

// ==================================
// سجل الطالبات والمعلمات
// ==================================

function renderStudents() {
    const table = document.getElementById("studentsTable");
    const total = document.getElementById("studentTotal");

    if (!table) return;

    table.innerHTML = "";

    students.forEach((student, index) => {
        const row = document.createElement("tr");

        const values = [
            index + 1,
            student.name,
            "الثالث العلمي",
            "مسجلة تجريبياً"
        ];

        values.forEach(value => {
            const cell = document.createElement("td");
            cell.textContent = value;
            row.appendChild(cell);
        });

        table.appendChild(row);
    });

    if (total) total.textContent = students.length;
}

function renderTeachers() {
    const table = document.getElementById("teachersTable");

    if (!table) return;

    table.innerHTML = "";

    teachers.forEach((teacher, index) => {
        const row = document.createElement("tr");

        const values = [
            index + 1,
            teacher.name,
            teacher.subject,
            "الثالث العلمي"
        ];

        values.forEach(value => {
            const cell = document.createElement("td");
            cell.textContent = value;
            row.appendChild(cell);
        });

        table.appendChild(row);
    });
}
