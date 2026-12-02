import type { Metadata } from "next";
import { desc, eq } from "drizzle-orm";
import { ProfessionalVerificationPage } from "@/features/professional-verification/verification-page";
import { requireRole } from "@/lib/auth/guards";
import { db } from "@/lib/database";
import { professionalVerification } from "@/lib/database/schema";

export const metadata: Metadata = { title: "Assessor qualification" };

export default async function AssessorVerificationRoute({ searchParams }: { searchParams: Promise<{ submitted?: string }> }) {
  const session = await requireRole(["assessor"]);
  if (!db) throw new Error("The database is not configured.");
  const [cases, query] = await Promise.all([
    db.select().from(professionalVerification).where(eq(professionalVerification.userId, session.user.id))
      .orderBy(desc(professionalVerification.createdAt)), searchParams,
  ]);
  return <ProfessionalVerificationPage kind="assessor" cases={cases.filter((item) => item.kind === "assessor")} submitted={query.submitted === "1"} />;
}
