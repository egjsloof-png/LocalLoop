import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Menu, X } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { useIsAdmin } from "@/hooks/use-is-admin";

type NavItem = { to?: string; href?: string; label: string };

const DEFAULT_ITEMS: NavItem[] = [
  { to: "/buurt", label: "In de buurt" },
  { to: "/kaart", label: "Kaart" },
  { to: "/adverteren", label: "Adverteren" },
  { to: "/voorwaarden", label: "Voorwaarden" },
];

const AUTH_ITEMS: NavItem[] = [
  { to: "/mijn", label: "Mijn advertenties" },
  { to: "/mijn-boekingen", label: "Mijn boekingen" },
  { to: "/berichten", label: "Berichten" },
  { to: "/favorieten", label: "Favorieten" },
  { to: "/notificaties", label: "Notificaties" },
  { to: "/profiel", label: "Profiel" },
];

export function MobileNav({
  extraItems = [],
  showAuthShortcuts = false,
}: {
  extraItems?: NavItem[];
  showAuthShortcuts?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const isAdmin = useIsAdmin();
  const items = [...DEFAULT_ITEMS, ...extraItems];

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        aria-label="Menu openen"
        className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-border bg-card text-foreground shadow-soft transition hover:bg-accent md:hidden"
      >
        <Menu className="h-5 w-5" aria-hidden="true" />
      </SheetTrigger>
      <SheetContent
        side="right"
        className="w-[85vw] max-w-sm bg-background p-0"
      >
        <SheetHeader className="flex flex-row items-center justify-between border-b border-border px-5 py-4">
          <SheetTitle className="font-serif text-xl">LocalLoop</SheetTitle>
          <button
            type="button"
            aria-label="Menu sluiten"
            onClick={() => setOpen(false)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </SheetHeader>
        <nav className="flex flex-col gap-1 px-3 py-4">
          {items.map((item) =>
            item.to ? (
              <Link
                key={item.label}
                to={item.to}
                onClick={() => setOpen(false)}
                className="rounded-lg px-4 py-3 text-base text-foreground transition hover:bg-accent"
              >
                {item.label}
              </Link>
            ) : (
              <a
                key={item.label}
                href={item.href}
                onClick={() => setOpen(false)}
                className="rounded-lg px-4 py-3 text-base text-foreground transition hover:bg-accent"
              >
                {item.label}
              </a>
            ),
          )}
          {showAuthShortcuts ? (
            <>
              <div className="mt-4 border-t border-border px-4 pt-4 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                Mijn LocalLoop
              </div>
              {AUTH_ITEMS.map((item) => (
                <Link
                  key={item.label}
                  to={item.to!}
                  onClick={() => setOpen(false)}
                  className="rounded-lg px-4 py-3 text-base text-foreground transition hover:bg-accent"
                >
                  {item.label}
                </Link>
              ))}
              {isAdmin ? (
                <Link
                  to="/admin"
                  onClick={() => setOpen(false)}
                  className="rounded-lg px-4 py-3 text-base text-foreground transition hover:bg-accent"
                >
                  Admin
                </Link>
              ) : null}
            </>
          ) : null}
          <Link
            to="/plaatsen"
            onClick={() => setOpen(false)}
            className="mt-4 inline-flex items-center justify-center rounded-full bg-primary px-5 py-3 text-sm font-medium text-primary-foreground shadow-soft transition hover:opacity-90"
          >
            Plaats een advertentie
          </Link>
        </nav>
      </SheetContent>
    </Sheet>
  );
}
