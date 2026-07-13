"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  FileText,
  Users,
  Building,
  DollarSign,
  Settings,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  Calculator,
  CheckCircle,
  FileBarChart
} from "lucide-react";

interface MenuItem {
  name: string;
  href: string;
  icon: React.ComponentType<{ size?: number }>;
}

interface SidebarProps {
  onToggle: (collapsed: boolean) => void;
}

export default function Sidebar({ onToggle }: SidebarProps) {
  const [user, setUser] = useState<any>(null);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    const savedUser = localStorage.getItem("user");
    if (savedUser) {
      setUser(JSON.parse(savedUser));
    }
  }, []);

  if (!user) return null;

  const getMenuItems = (role: string): MenuItem[] => {
    if (role.toLowerCase() === "asset") {
      return [
        { name: "Requests", href: "/asset/dashboard", icon: LayoutDashboard },
        { name: "Settlement", href: "/settlement", icon: CheckCircle },
        { name: "Settlement Report", href: "/settlement-report", icon: FileBarChart },
        { name: "Vendors", href: "/vendors", icon: Users },
        { name: "Departments", href: "/departments", icon: Building },
        { name: "Budgets", href: "/budgets", icon: DollarSign },
        { name: "UMK", href: "/umk", icon: Calculator },
        { name: "Settings", href: "/settings", icon: Settings },
      ];
    } else {
      // Requestor or default
      return [
        { name: "New Request", href: "/requests/new", icon: FileText },
        { name: "Reports", href: "/reports", icon: BarChart3 },
      ];
    }
  };

  const menuItems = getMenuItems(user.role);

  return (
    <aside className={`bg-secondary text-secondary-foreground transition-all duration-300 ${
      isCollapsed ? 'w-16' : 'w-64'
    } min-h-screen fixed left-0 top-0 pt-16 z-40`}>
      <div className="p-4">
        <button
          onClick={() => {
            setIsCollapsed(!isCollapsed);
            onToggle(!isCollapsed); // Notify parent about collapse state
          }}
          className="w-full flex justify-center p-2 hover:bg-accent rounded"
        >
          {isCollapsed ? <ChevronRight size={20} /> : <ChevronLeft size={20} />}
        </button>
      </div>

      <nav className="px-2">
        {menuItems.map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.href;
          return (
            <Link
              key={item.name}
              href={item.href}
              className={`flex items-center px-4 py-3 mb-1 rounded transition ${
                isActive
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
              }`}
            >
              <Icon size={20} className="mr-3" />
              {!isCollapsed && <span>{item.name}</span>}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}