export const dynamic = "force-dynamic";

import { InstructorStatusPage } from "../_components/status-page";

export default function TransferredInstructorsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return <InstructorStatusPage status="transferred" basePath="/instructors/transferred" searchParams={searchParams} />;
}
