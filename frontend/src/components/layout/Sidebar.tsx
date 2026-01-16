import { NavLink } from "react-router-dom";
import {
  LayoutDashboard,
  FolderKanban,
  CheckSquare,
  Clock,
  FileSpreadsheet,
  Settings,
  BarChart3,
  Users,
  DollarSign,
  Building2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/lib/auth";

interface NavItem {
  name: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  roles?: string[];
}

interface NavSection {
  title?: string;
  items: NavItem[];
  roles?: string[];
}

const navSections: NavSection[] = [
  {
    items: [
      { name: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
    ],
  },
  {
    title: "Project Management",
    items: [
      { name: "Projects", href: "/projects", icon: FolderKanban },
      { name: "Tasks", href: "/tasks", icon: CheckSquare },
    ],
  },
  {
    title: "Time Tracking",
    items: [
      { name: "Time Entries", href: "/time-entries", icon: Clock },
      { name: "Timesheets", href: "/timesheets", icon: FileSpreadsheet },
      { name: "Reports", href: "/reports", icon: BarChart3, roles: ["manager", "admin"] },
    ],
  },
  {
    title: "Admin",
    roles: ["admin"],
    items: [
      { name: "Users", href: "/admin/users", icon: Users },
      { name: "Rates", href: "/admin/rates", icon: DollarSign },
      { name: "Company", href: "/admin/company", icon: Building2 },
    ],
  },
];

export default function Sidebar() {
  const user = useAuthStore((state) => state.user);
  const userRole = user?.role || "employee";

  const filteredSections = navSections
    .filter((section) => !section.roles || section.roles.includes(userRole))
    .map((section) => ({
      ...section,
      items: section.items.filter(
        (item) => !item.roles || item.roles.includes(userRole)
      ),
    }))
    .filter((section) => section.items.length > 0);

  return (
    <aside className="flex w-64 flex-col border-r bg-card">
      <div className="flex h-14 items-center border-b px-4">
        <span className="text-xl font-bold text-primary">WorkHub</span>
      </div>

      <nav className="flex-1 overflow-y-auto p-3">
        {filteredSections.map((section, sectionIndex) => (
          <div key={section.title || "main"} className={sectionIndex > 0 ? "mt-6" : ""}>
            {section.title && (
              <p className="mb-2 px-3 text-xs font-semibold uppercase text-muted-foreground">
                {section.title}
              </p>
            )}
            <div className="space-y-1">
              {section.items.map((item) => (
                <NavLink
                  key={item.name}
                  to={item.href}
                  className={({ isActive }) =>
                    cn(
                      "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                      isActive
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                    )
                  }
                >
                  <item.icon className="h-5 w-5" />
                  {item.name}
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t p-3">
        <NavLink
          to="/settings"
          className={({ isActive }) =>
            cn(
              "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
              isActive
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
            )
          }
        >
          <Settings className="h-5 w-5" />
          Settings
        </NavLink>
      </div>
    </aside>
  );
}
