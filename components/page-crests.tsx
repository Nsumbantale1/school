import Image from "next/image";

/** Green bar with Land Forces on the left and Field Artillery on the right. */
export function CrestHeader() {
  return (
    <div
      className="flex h-[4.75rem] shrink-0 items-center justify-between gap-3 px-3 sm:px-6"
      style={{ backgroundColor: "#0b5c34", color: "#ffffff" }}
    >
      <span className="flex shrink-0 items-center justify-center rounded-md bg-white p-0.5">
        <Image
          src="/land-forces-command.png"
          alt="Land Forces Command"
          width={72}
          height={72}
          priority
          className="object-contain"
          style={{ width: 60, height: 60 }}
        />
      </span>
      <div className="min-w-0 text-center">
        <p className="truncate text-[13px] font-bold tracking-[0.14em] sm:text-base">
          SCHOOL OF FIELD ARTILLERY
        </p>
        <p
          className="truncate text-[10px] font-medium tracking-[0.16em] sm:text-[11px]"
          style={{ color: "#f3d37a" }}
        >
          TRAINING RECORDS MANAGEMENT SYSTEM
        </p>
      </div>
      <Image
        src="/crests/field-artillery.jpg"
        alt="School of Field Artillery"
        width={72}
        height={72}
        priority
        className="shrink-0 rounded-sm bg-white object-contain"
        style={{ width: 68, height: 68 }}
      />
    </div>
  );
}
