"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  popNavStack,
  recordNavigation,
  structuralBackHref,
} from "@/lib/utils/nav-history";

export function GlobalBackButton() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const search = searchParams.toString();
  const href = search ? `${pathname}?${search}` : pathname;
  const [ready, setReady] = useState(false);
  const [canBack, setCanBack] = useState(false);

  useEffect(() => {
    setCanBack(recordNavigation(href).canBack);
    setReady(true);
  }, [href]);

  // Same markup on the server and the first client render. The button
  // appears after mount so history and search params cannot mismatch.
  if (!ready) {
    return <span className="inline-block h-8 w-8 shrink-0" aria-hidden="true" />;
  }

  const fallback = structuralBackHref(pathname, search);
  if (!canBack && !fallback) return null;

  function handleBack() {
    const previous = popNavStack();
    if (previous) {
      router.back();
      return;
    }
    const next = structuralBackHref(pathname, search);
    if (next) router.push(next);
  }

  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      className="h-8 shrink-0 gap-1.5 px-2 text-muted-foreground hover:text-foreground"
      onClick={handleBack}
      aria-label="Back"
    >
      <ArrowLeft className="h-4 w-4" />
      <span className="hidden sm:inline">Back</span>
    </Button>
  );
}
