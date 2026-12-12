const NAV_STACK_KEY = "sofa-nav-stack";
const MAX_STACK = 50;

export function readNavStack(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = sessionStorage.getItem(NAV_STACK_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((entry): entry is string => typeof entry === "string");
  } catch {
    return [];
  }
}

function writeNavStack(stack: string[]) {
  sessionStorage.setItem(NAV_STACK_KEY, JSON.stringify(stack.slice(-MAX_STACK)));
}

/** Record the page the user just landed on. Pops when they return to the previous entry. */
export function recordNavigation(href: string): { canBack: boolean } {
  let stack = readNavStack();
  if (stack[stack.length - 1] === href) {
    return { canBack: stack.length > 1 };
  }
  if (stack.length >= 2 && stack[stack.length - 2] === href) {
    stack = stack.slice(0, -1);
  } else {
    stack = [...stack, href];
  }
  writeNavStack(stack);
  return { canBack: stack.length > 1 };
}

/** Drop the current page and return the one before it. */
export function popNavStack(): string | null {
  const stack = readNavStack();
  if (stack.length < 2) return null;
  const previous = stack[stack.length - 2];
  writeNavStack(stack.slice(0, -1));
  return previous;
}

/** Where to go when this tab has no in-app history yet. */
export function structuralBackHref(pathname: string, search: string): string | null {
  if (pathname === "/dashboard" && !search) return null;
  if (search) return pathname;
  const parts = pathname.split("/").filter(Boolean);
  if (parts.length <= 1) return "/dashboard";
  return `/${parts.slice(0, -1).join("/")}`;
}
