"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  BriefcaseBusiness,
  Building2,
  ClipboardCheck,
  Compass,
  FileCheck2,
  LayoutDashboard,
  ListTodo,
  Menu,
  MessageSquareText,
  Settings,
  ShieldCheck,
  Tags,
  Users,
  type LucideIcon,
} from "lucide-react";
import { DismissibleDetails } from "@/components/shared/dismissible-details";

type WorkspaceKind = "learner" | "assessor" | "admin" | "employer";
type NavigationItem = { label: string; href: string; icon: LucideIcon };

const navigation: Record<WorkspaceKind, NavigationItem[]> = {
  learner: [
    { label: "Overview", href: "/dashboard", icon: LayoutDashboard },
    { label: "Assessments", href: "/dashboard/assessment", icon: ClipboardCheck },
    { label: "Skills Passport", href: "/dashboard/passport", icon: ShieldCheck },
    { label: "Opportunities", href: "/dashboard/opportunities", icon: BriefcaseBusiness },
    { label: "Career guidance", href: "/dashboard/guidance", icon: Compass },
    { label: "Tasks", href: "/dashboard/tasks", icon: ListTodo },
  ],
  employer: [
    { label: "Talent discovery", href: "/employer", icon: LayoutDashboard },
    { label: "Opportunities", href: "/employer/opportunities", icon: BriefcaseBusiness },
    { label: "Role tasks", href: "/employer/tasks", icon: ListTodo },
    { label: "Organization verification", href: "/employer/verification", icon: Building2 },
  ],
  assessor: [
    { label: "Reviews & calibration", href: "/assessor", icon: FileCheck2 },
    { label: "Verification", href: "/assessor/verification", icon: ShieldCheck },
  ],
  admin: [
    { label: "Overview", href: "/admin", icon: LayoutDashboard },
    { label: "Users", href: "/admin/users", icon: Users },
    { label: "Assessment operations", href: "/admin/assessments", icon: ClipboardCheck },
    { label: "Assessment roles", href: "/admin/roles", icon: FileCheck2 },
    { label: "Opportunities", href: "/admin/opportunities", icon: BriefcaseBusiness },
    { label: "Verifications", href: "/admin/verifications", icon: ShieldCheck },
    { label: "Taxonomy", href: "/admin/taxonomy", icon: Tags },
    { label: "Message reports", href: "/admin/messages", icon: MessageSquareText },
    { label: "Audit log", href: "/admin/audit", icon: Activity },
    { label: "Settings", href: "/admin/settings", icon: Settings },
  ],
};

function isActive(pathname: string, href: string) {
  if (pathname === href) return true;
  return href !== "/dashboard" && href !== "/employer" && href !== "/assessor" && href !== "/admin"
    ? pathname.startsWith(`${href}/`)
    : false;
}

export function WorkspaceNavigation({ kind }: { kind: WorkspaceKind }) {
  const pathname = usePathname();
  const items = navigation[kind];
  const label = `${kind[0].toUpperCase()}${kind.slice(1)} workspace navigation`;

  function links(mobile = false) {
    return items.map(({ label: itemLabel, href, icon: Icon }) => {
      const active = isActive(pathname, href);
      return (
        <Link
          key={href}
          href={href}
          aria-current={active ? "page" : undefined}
          className={`inline-flex items-center gap-2 rounded-md px-3 py-2 text-xs font-medium transition-colors ${
            active
              ? "bg-accent-50 text-accent-900"
              : "text-surface-600 hover:bg-surface-100 hover:text-navy-900"
          } ${mobile ? "w-full" : "shrink-0"}`}
        >
          <Icon size={15} aria-hidden="true" />
          {itemLabel}
        </Link>
      );
    });
  }

  return (
    <div className="border-t border-surface-100">
      <nav aria-label={label} className="hidden min-h-11 items-center gap-1 overflow-x-auto py-1 md:flex">
        {links()}
      </nav>
      <div className="relative py-1 md:hidden">
        <DismissibleDetails className="relative">
          <summary className="inline-flex min-h-10 cursor-pointer list-none items-center gap-2 rounded-md px-2 text-sm font-medium text-surface-700 hover:bg-surface-100 focus-visible:outline-none">
            <Menu size={17} aria-hidden="true" />
            Pages
          </summary>
          <nav
            aria-label={label}
            className="absolute left-0 top-full z-30 grid w-[min(320px,calc(100vw-32px))] gap-1 rounded-xl border border-surface-200 bg-white p-2 shadow-elevated"
          >
            {links(true)}
          </nav>
        </DismissibleDetails>
      </div>
    </div>
  );
}
