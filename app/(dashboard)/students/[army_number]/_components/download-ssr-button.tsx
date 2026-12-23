"use client";

import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Download, Loader2 } from "lucide-react";
import { toast } from "sonner";
import type { StudentServiceRecord } from "@/lib/utils/student-service-record";
import { selectServiceRecordCourses } from "@/lib/utils/service-record-marks";
import { downloadServiceRecordPdf } from "@/lib/utils/ssr-pdf";

interface DownloadSsrButtonProps {
  record: StudentServiceRecord;
}

async function downloadSelected(record: StudentServiceRecord, enrollmentIds: number[]) {
  if (enrollmentIds.length === 0) {
    toast.error("Choose at least one course.");
    return;
  }
  await downloadServiceRecordPdf(selectServiceRecordCourses(record, enrollmentIds));
  toast.success(
    enrollmentIds.length === record.enrollments.length
      ? "Training record for all courses downloaded."
      : enrollmentIds.length === 1
        ? "Training record for one course downloaded."
        : `Training record for ${enrollmentIds.length} courses downloaded.`
  );
}

export function DownloadSsrButton({ record }: DownloadSsrButtonProps) {
  const allIds = useMemo(
    () => record.enrollments.map((enrollment) => enrollment.enrollmentId),
    [record.enrollments]
  );
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<number[]>(allIds);
  const [downloading, setDownloading] = useState(false);
  const allSelected = allIds.length > 0 && selected.length === allIds.length;

  function toggle(enrollmentId: number, checked: boolean) {
    setSelected((current) =>
      checked
        ? current.includes(enrollmentId)
          ? current
          : [...current, enrollmentId]
        : current.filter((id) => id !== enrollmentId)
    );
  }

  async function handleDownload(enrollmentIds: number[]) {
    setDownloading(true);
    try {
      await downloadSelected(record, enrollmentIds);
      setOpen(false);
    } catch (error) {
      console.error("SSR PDF download error:", error);
      toast.error("Failed to download PDF. Please try again.");
    } finally {
      setDownloading(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) setSelected(allIds);
      }}
    >
      <DialogTrigger asChild>
        <Button variant="default" className="print:hidden" disabled={record.enrollments.length === 0}>
          <Download className="mr-2 h-4 w-4" />
          Download PDF
        </Button>
      </DialogTrigger>
      <DialogContent className="print:hidden sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Download training record</DialogTitle>
          <DialogDescription>
            Download every course, one course, or any courses you tick, including two courses.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <label className="flex items-center gap-2 text-sm font-medium">
            <Checkbox
              checked={allSelected}
              onCheckedChange={(checked) => setSelected(checked === true ? allIds : [])}
            />
            All courses
          </label>
          <div className="max-h-64 space-y-2 overflow-y-auto rounded-lg border p-3">
            {record.enrollments.map((enrollment) => {
              const checked = selected.includes(enrollment.enrollmentId);
              return (
                <div key={enrollment.enrollmentId} className="flex items-start justify-between gap-3">
                  <label className="flex items-start gap-2 text-sm">
                    <Checkbox
                      checked={checked}
                      onCheckedChange={(value) => toggle(enrollment.enrollmentId, value === true)}
                      className="mt-0.5"
                    />
                    <span>
                      <span className="font-medium">{enrollment.courseCode}</span>
                      <span className="block text-muted-foreground">
                        {enrollment.courseName} · {enrollment.intakeNumber} ({enrollment.year})
                      </span>
                    </span>
                  </label>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={downloading}
                    onClick={() => handleDownload([enrollment.enrollmentId])}
                  >
                    This course
                  </Button>
                </div>
              );
            })}
          </div>
        </div>
        <DialogFooter>
          <Button
            type="button"
            onClick={() => handleDownload(selected)}
            disabled={downloading || selected.length === 0}
          >
            {downloading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Download className="mr-2 h-4 w-4" />}
            {allSelected ? "Download all courses" : `Download ${selected.length} selected`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function DownloadCourseRecordButton({
  record,
  enrollmentId,
}: {
  record: StudentServiceRecord;
  enrollmentId: number;
}) {
  const [downloading, setDownloading] = useState(false);

  async function handleDownload() {
    setDownloading(true);
    try {
      await downloadSelected(record, [enrollmentId]);
    } catch (error) {
      console.error("SSR PDF download error:", error);
      toast.error("Failed to download PDF. Please try again.");
    } finally {
      setDownloading(false);
    }
  }

  return (
    <Button type="button" variant="outline" size="sm" onClick={handleDownload} disabled={downloading}>
      {downloading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Download className="mr-2 h-4 w-4" />}
      Download this course
    </Button>
  );
}
