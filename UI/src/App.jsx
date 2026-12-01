import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import Layout from "./components/Layout";
import { HOME_BY_ROLE } from "./components/navigation";
import ProtectedRoute from "./components/ProtectedRoute";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { ToastProvider } from "./context/ToastContext";
import Login from "./pages/Login";
import ChangePassword from "./pages/common/ChangePassword";
import Notices from "./pages/common/Notices";

import AdminAttendance from "./pages/admin/Attendance";
import AdminDashboard from "./pages/admin/Dashboard";
import Exams from "./pages/admin/Exams";
import {
  AcademicYears,
  Announcements,
  Classes,
  FeeStructures,
  SubjectAllocation,
  Subjects,
} from "./pages/admin/MasterData";
import Payments from "./pages/admin/Payments";
import Students from "./pages/admin/Students";
import Teachers from "./pages/admin/Teachers";
import AdminTimetable from "./pages/admin/Timetable";
import Users from "./pages/admin/Users";

import TeacherAssignments from "./pages/teacher/Assignments";
import TeacherAttendance from "./pages/teacher/Attendance";
import TeacherClasses from "./pages/teacher/Classes";
import TeacherDashboard from "./pages/teacher/Dashboard";
import Marks from "./pages/teacher/Marks";
import TeacherMaterials from "./pages/teacher/Materials";
import TeacherProfile from "./pages/teacher/Profile";
import TeacherTimetable from "./pages/teacher/Timetable";

import Academics from "./pages/student/Academics";
import StudentAttendance from "./pages/student/Attendance";
import ExamReport from "./pages/student/ExamReport";
import Fees from "./pages/student/Fees";
import StudentHome from "./pages/student/Home";
import StudentMaterials from "./pages/student/Materials";
import StudentProfile from "./pages/student/Profile";
import Results from "./pages/student/Results";

import "./App.css";

function RoleHome() {
  const { user } = useAuth();
  return <Navigate to={HOME_BY_ROLE[user?.role] || "/login"} replace />;
}

const only = (roles, element) => <ProtectedRoute roles={roles}>{element}</ProtectedRoute>;

function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<Login />} />

            {/* Everything inside Layout requires login */}
            <Route
              element={
                <ProtectedRoute>
                  <Layout />
                </ProtectedRoute>
              }
            >
              <Route path="/" element={<RoleHome />} />
              <Route path="/change-password" element={<ChangePassword />} />
              <Route path="/notices" element={<Notices />} />

              {/* Admin */}
              <Route path="/admin" element={only(["admin"], <AdminDashboard />)} />
              <Route path="/admin/students" element={only(["admin"], <Students />)} />
              <Route path="/admin/teachers" element={only(["admin"], <Teachers />)} />
              <Route path="/admin/users" element={only(["admin"], <Users />)} />
              <Route path="/admin/classes" element={only(["admin"], <Classes />)} />
              <Route path="/admin/subjects" element={only(["admin"], <Subjects />)} />
              <Route path="/admin/allocations" element={only(["admin"], <SubjectAllocation />)} />
              <Route path="/admin/timetable" element={only(["admin"], <AdminTimetable />)} />
              <Route path="/admin/years" element={only(["admin"], <AcademicYears />)} />
              <Route path="/admin/exams" element={only(["admin"], <Exams />)} />
              <Route path="/admin/attendance" element={only(["admin"], <AdminAttendance />)} />
              <Route path="/admin/fee-structures" element={only(["admin"], <FeeStructures />)} />
              <Route path="/admin/payments" element={only(["admin"], <Payments />)} />
              <Route path="/admin/announcements" element={only(["admin"], <Announcements />)} />

              {/* Teacher */}
              <Route path="/teacher" element={only(["teacher"], <TeacherDashboard />)} />
              <Route path="/teacher/classes" element={only(["teacher"], <TeacherClasses />)} />
              <Route path="/teacher/timetable" element={only(["teacher"], <TeacherTimetable />)} />
              <Route path="/teacher/attendance" element={only(["teacher"], <TeacherAttendance />)} />
              <Route path="/teacher/marks" element={only(["teacher"], <Marks />)} />
              <Route path="/teacher/materials" element={only(["teacher"], <TeacherMaterials />)} />
              <Route path="/teacher/assignments" element={only(["teacher"], <TeacherAssignments />)} />
              <Route path="/teacher/profile" element={only(["teacher"], <TeacherProfile />)} />

              {/* Student */}
              <Route path="/student" element={only(["student"], <StudentHome />)} />
              <Route path="/student/academics" element={only(["student"], <Academics />)} />
              <Route path="/student/exam-report" element={only(["student"], <ExamReport />)} />
              <Route path="/student/results" element={only(["student"], <Results />)} />
              <Route path="/student/attendance" element={only(["student"], <StudentAttendance />)} />
              <Route path="/student/materials" element={only(["student"], <StudentMaterials />)} />
              <Route path="/student/fees" element={only(["student"], <Fees />)} />
              <Route path="/student/profile" element={only(["student"], <StudentProfile />)} />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </ToastProvider>
    </AuthProvider>
  );
}

export default App;
