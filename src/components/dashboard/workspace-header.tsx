import type { ReactNode } from "react";
import { WorkspaceMenu } from "@/components/dashboard/workspace-menu";
import { WorkspaceNavigation } from "@/components/dashboard/workspace-navigation";
import { BrandLogo } from "@/components/shared/brand-logo";

type WorkspaceKind = "learner" | "assessor" | "admin" | "employer";

export function WorkspaceHeader({ kind, label, children }: { kind: WorkspaceKind; label: string; children?: ReactNode }) {
  return (
    <header className="sticky top-0 z-20 border-b border-surface-200 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <div className="flex min-h-[64px] items-center justify-between gap-4 py-1">
          <BrandLogo compact />
          <div className="hidden text-sm text-surface-500 lg:block">{label}</div>
          <div className="ml-auto flex items-center gap-1.5">{children}<WorkspaceMenu kind={kind} /></div>
        </div>
        <WorkspaceNavigation kind={kind} />
      </div>
    </header>
  );
}
