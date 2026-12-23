"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { promotePersonnelAction } from "../actions";

export function PromoteInstructorButton({ personnelId }: { personnelId: number }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  return (
    <Button
      type="button"
      size="sm"
      disabled={pending}
      onClick={async () => {
        setPending(true);
        const result = await promotePersonnelAction(personnelId);
        if (!result.success) {
          setPending(false);
          toast.error(result.error);
          return;
        }
        router.push(`/instructors/${result.id}`);
        router.refresh();
      }}
    >
      {pending ? "Adding..." : "Add to instructors"}
    </Button>
  );
}
