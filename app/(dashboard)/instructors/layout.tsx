import { getSessionUser } from "@/lib/auth";
import { InstructorNav } from "./_components/instructor-nav";

export default async function InstructorsLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  return (
    <div className="space-y-6">
      <InstructorNav role={user?.role ?? ""} />
      {children}
    </div>
  );
}
