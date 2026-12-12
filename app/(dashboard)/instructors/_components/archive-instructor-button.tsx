"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { archiveInstructor, restoreInstructor } from "../actions";

export function ArchiveInstructorButton({
  id,
  archived,
}: {
  id: string;
  archived: boolean;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function run() {
    setPending(true);
    const result = archived
      ? await restoreInstructor(id)
      : await archiveInstructor(id);
    setPending(false);
    if (result.success) {
      toast.success(archived ? "Instructor restored." : "Instructor archived.");
      router.refresh();
      return;
    }
    toast.error(result.error ?? "Could not update this record.");
  }

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button type="button" variant="outline" disabled={pending}>
          {archived ? "Restore" : "Archive"}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {archived ? "Restore this instructor?" : "Archive this instructor?"}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {archived
              ? "The record returns to the active roster."
              : "The record stays in the school database and can be restored. It leaves the active roster."}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={run} disabled={pending}>
            {archived ? "Restore" : "Archive"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
