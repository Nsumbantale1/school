import Link from "next/link";
import { Bell } from "lucide-react";

type Notice = {
  id: number;
  title: string;
  body: string;
};

export function AdminEditAlarm({ notices }: { notices: Notice[] }) {
  if (notices.length === 0) return null;

  return (
    <div className="mb-4 space-y-2">
      {notices.slice(0, 3).map((notice) => (
        <Link
          key={notice.id}
          href="/admin-edits"
          className="flex items-start gap-3 rounded-lg border border-[#d7c48a] bg-[#fbf6e8] px-4 py-3 text-[#3a3224] shadow-sm transition hover:brightness-95"
        >
          <Bell className="mt-0.5 h-5 w-5 shrink-0 text-[#8a6a22]" />
          <span>
            <span className="block text-sm font-semibold">{notice.title}</span>
            <span className="mt-0.5 block text-sm">{notice.body}</span>
          </span>
        </Link>
      ))}
    </div>
  );
}
