import type { ComponentType, ReactNode } from "react";
import {
  Award,
  Briefcase,
  GraduationCap,
  Heart,
  IdCard,
  MapPin,
  MessageSquare,
  Shield,
} from "lucide-react";
import { maritalStatusLabel, personnelHeading } from "@/lib/instructor-management/roster";

type PersonDetails = {
  armyNumber: string;
  computerNumber: string;
  rank: string;
  name: string;
  appointment: string;
  trade: string;
  education: string;
  maritalStatus?: string;
  unit: string;
  remarks?: string;
};

export function PersonnelDetails({ person }: { person: PersonDetails }) {
  return (
    <div className="space-y-5">
      <div className="relative overflow-hidden rounded-2xl border border-primary/15 bg-gradient-to-br from-primary/10 via-card to-highlight-soft/70 p-5 shadow-sm">
        <div className="absolute inset-y-0 left-0 w-1.5 bg-gradient-to-b from-maroon via-highlight to-primary" />
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-maroon">Personnel record</p>
        <h2 className="mt-2 text-2xl font-semibold tracking-tight">{personnelHeading(person)}</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          <Chip label={`C/NO ${person.computerNumber || "—"}`} />
          <Chip label={person.appointment || "No appointment"} />
          <Chip label={person.unit || "No unit"} />
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Section title="Service" hint="Rank, appointment, and posting">
          <Field icon={Shield} label="Army number" value={person.armyNumber} />
          <Field icon={IdCard} label="C/NO" value={person.computerNumber} />
          <Field icon={Award} label="Rank" value={person.rank} />
          <Field icon={Briefcase} label="Appointment" value={person.appointment} />
          <Field icon={Briefcase} label="Trade" value={person.trade} />
          <Field icon={MapPin} label="Unit" value={person.unit} />
        </Section>
        <Section title="Personal" hint="Education and other particulars">
          <Field icon={GraduationCap} label="Education" value={person.education} />
          <Field icon={Heart} label="Marital status" value={maritalStatusLabel(person.maritalStatus ?? "")} />
          <Field icon={MessageSquare} label="Remarks" value={person.remarks ?? ""} />
        </Section>
      </div>
    </div>
  );
}

function Section({
  title,
  hint,
  children,
}: {
  title: string;
  hint: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-2xl border bg-card p-4 shadow-sm">
      <div className="mb-3 border-b pb-3">
        <h3 className="text-sm font-semibold tracking-tight">{title}</h3>
        <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>
      </div>
      <dl className="grid gap-2 sm:grid-cols-2">{children}</dl>
    </section>
  );
}

function Field({
  icon: Icon,
  label,
  value,
}: {
  icon: ComponentType<{ className?: string }>;
  label: string;
  value: string;
}) {
  return (
    <div className="group flex items-start gap-3 rounded-xl border border-transparent bg-muted/50 px-3 py-2.5 transition-all duration-200 hover:-translate-y-0.5 hover:border-highlight/40 hover:bg-highlight-soft/70 hover:shadow-sm">
      <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
        <Icon className="size-4" />
      </span>
      <div className="min-w-0">
        <dt className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">{label}</dt>
        <dd className="mt-0.5 whitespace-pre-wrap text-sm font-medium text-foreground">{value || "—"}</dd>
      </div>
    </div>
  );
}

function Chip({ label }: { label: string }) {
  return (
    <span className="rounded-full border border-primary/15 bg-background/80 px-2.5 py-1 text-xs font-medium text-foreground shadow-sm">
      {label}
    </span>
  );
}
