import {
  BarChart3,
  BookOpen,
  BookOpenCheck,
  CalendarCheck,
  CalendarDays,
  CalendarRange,
  ClipboardPen,
  CreditCard,
  FileText,
  FolderOpen,
  GraduationCap,
  Home,
  KeyRound,
  Layers,
  LayoutDashboard,
  Library,
  Megaphone,
  NotebookPen,
  Receipt,
  School,
  ShieldCheck,
  Trophy,
  UserCog,
  UserRound,
  Users,
  Wallet,
} from "lucide-react";

// Sidebar sections per role. Each item: [path, label, icon]
export const NAVIGATION = {
  admin: [
    { section: "Overview", items: [["/admin", "Dashboard", LayoutDashboard]] },
    {
      section: "People",
      items: [
        ["/admin/students", "Students", GraduationCap],
        ["/admin/teachers", "Teachers", Users],
        ["/admin/users", "User Accounts", ShieldCheck],
      ],
    },
    {
      section: "Academics",
      items: [
        ["/admin/classes", "Classes", School],
        ["/admin/subjects", "Subjects", BookOpen],
        ["/admin/allocations", "Subject Allocation", Layers],
        ["/admin/timetable", "Timetable", CalendarDays],
        ["/admin/years", "Academic Years", CalendarRange],
      ],
    },
    {
      section: "Examination",
      items: [
        ["/admin/exams", "Exams & Results", Trophy],
        ["/admin/attendance", "Attendance", CalendarCheck],
      ],
    },
    {
      section: "Finance",
      items: [
        ["/admin/fee-structures", "Fee Structures", Receipt],
        ["/admin/payments", "Fee Collection", Wallet],
      ],
    },
    {
      section: "Settings",
      items: [
        ["/admin/announcements", "Announcements", Megaphone],
        ["/change-password", "Change Password", KeyRound],
      ],
    },
  ],
  teacher: [
    { section: "Overview", items: [["/teacher", "Dashboard", LayoutDashboard]] },
    {
      section: "Teaching",
      items: [
        ["/teacher/classes", "My Classes", School],
        ["/teacher/timetable", "My Timetable", CalendarDays],
        ["/teacher/attendance", "Mark Attendance", CalendarCheck],
        ["/teacher/marks", "Marks Entry", ClipboardPen],
      ],
    },
    {
      section: "Resources",
      items: [
        ["/teacher/materials", "Study Material", FolderOpen],
        ["/teacher/assignments", "Assignments", NotebookPen],
        ["/notices", "Notices", Megaphone],
      ],
    },
    {
      section: "Settings",
      items: [
        ["/teacher/profile", "My Profile", UserCog],
        ["/change-password", "Change Password", KeyRound],
      ],
    },
  ],
  student: [
    { section: "Overview", items: [["/student", "Home", Home]] },
    {
      section: "Learning",
      items: [
        ["/student/academics", "Academics", BookOpenCheck],
        ["/student/materials", "Study Material", Library],
        ["/student/attendance", "Attendance", CalendarCheck],
      ],
    },
    {
      section: "Examination",
      items: [
        ["/student/exam-report", "Exam Report", FileText],
        ["/student/results", "Result", BarChart3],
      ],
    },
    {
      section: "Fees",
      items: [["/student/fees", "Pay Fees", CreditCard]],
    },
    {
      section: "Account",
      items: [
        ["/notices", "Notices", Megaphone],
        ["/student/profile", "Update Details", UserRound],
        ["/change-password", "Change Password", KeyRound],
      ],
    },
  ],
};

export const HOME_BY_ROLE = { admin: "/admin", teacher: "/teacher", student: "/student" };

