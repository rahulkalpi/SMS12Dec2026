import { GraduationCap, LogOut } from "lucide-react";
import { NavLink, Outlet } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { initials } from "../utils/format";
import { HOME_BY_ROLE, NAVIGATION } from "./navigation";

// Shared frame for all logged-in pages (analogy: _Layout.cshtml).
// <Outlet /> is where the current page renders (like @RenderBody()).
function Layout() {
  const { user, logout } = useAuth();
  const sections = NAVIGATION[user?.role] || [];
  const home = HOME_BY_ROLE[user?.role];

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <div className="logo">
            <GraduationCap size={19} />
          </div>
          <span>
            SchoolDesk
            <small>School Management</small>
          </span>
        </div>

        <nav className="sidebar-nav">
          {sections.map((s) => (
            <div key={s.section}>
              <div className="nav-section">{s.section}</div>
              {s.items.map(([to, label, Icon]) => (
                <NavLink key={to} to={to} end={to === home} className="nav-item" title={label}>
                  <Icon size={17} />
                  <span className="label">{label}</span>
                </NavLink>
              ))}
            </div>
          ))}
        </nav>

        <div className="sidebar-user">
          <div className="avatar">{initials(user?.full_name)}</div>
          <div className="who">
            <strong>{user?.full_name}</strong>
            <span>{user?.role}</span>
          </div>
          <button className="icon-btn" onClick={logout} title="Log out">
            <LogOut size={17} />
          </button>
        </div>
      </aside>

      <main className="main">
        <Outlet />
      </main>
    </div>
  );
}

export default Layout;
