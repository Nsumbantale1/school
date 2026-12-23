export const dynamic = "force-dynamic";

import { InstructorStatusPage } from "../_components/status-page";

export default function RetiredInstructorsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return <InstructorStatusPage status="retired" basePath="/instructors/retired" searchParams={searchParams} />;
}
