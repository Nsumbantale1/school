export const dynamic = "force-dynamic";

import { InstructorStatusPage } from "../_components/status-page";

export default function UnavailableInstructorsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return <InstructorStatusPage status="temporarily_unavailable" basePath="/instructors/unavailable" searchParams={searchParams} />;
}
