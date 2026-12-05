import type { ReactNode } from "react";
import { WorkspaceMenu } from "@/components/dashboard/workspace-menu";
import { BrandLogo } from "@/components/shared/brand-logo";

type WorkspaceKind = "learner" | "assessor" | "admin" | "employer";

export function WorkspaceHeader({ kind, label, children }: { kind: WorkspaceKind; label: string; children?: ReactNode }) {
  return <header className="border-b border-surface-200 bg-white"><div className="mx-auto flex min-h-[64px] max-w-7xl items-center justify-between gap-4 px-5 py-1 sm:px-8"><BrandLogo compact /><div className="hidden text-sm text-surface-500 lg:block">{label}</div><div className="ml-auto flex items-center gap-1.5">{children}<WorkspaceMenu kind={kind} /></div></div></header>;
}
