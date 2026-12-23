export const dynamic = "force-dynamic";

import { InstructorStatusPage } from "../_components/status-page";

export default function ActiveInstructorsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return <InstructorStatusPage status="active" basePath="/instructors/active" searchParams={searchParams} />;
}
