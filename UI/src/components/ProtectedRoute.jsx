import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { HOME_BY_ROLE } from "./navigation";

// Wraps pages that need login (like [Authorize]); `roles` limits them to certain roles
// (like [Authorize(Roles = "admin")]). The API enforces the same rules server-side.
function ProtectedRoute({ children, roles }) {
  const { token, user } = useAuth();

  if (!token || !user) {
    return <Navigate to="/login" replace />;
  }
  if (roles && !roles.includes(user.role)) {
    return <Navigate to={HOME_BY_ROLE[user.role] || "/login"} replace />;
  }
  return children;
}

export default ProtectedRoute;
