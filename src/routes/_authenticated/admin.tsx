import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import {
  getMyAdminRole,
  listReports,
  updateReportStatus,
  listAdInquiries,
  updateAdInquiryStatus,
} from "@/lib/admin.functions";
import { AuthNavButton } from "@/components/auth-nav-button";
import { IconLoop, IconShield } from "@/components/icons";

export const Route = createFileRoute("/_authenticated/admin")({
  beforeLoad: async () => {
    const { role } = await getMyAdminRole();
    if (!role) {
      throw redirect({ to: "/" });
    }
    return { adminRole: role };
  },
  component: AdminDashboard,
  head: () => ({ meta: [{ title: "Admin — LocalLoop" }] }),
});

type Tab = "meldingen" | "adverteren";

const REPORT_STATUS_LABEL: Record<string, string> = {
  open: "Open",
  in_behandeling: "In behandeling",
  afgehandeld: "Afgehandeld",
  afgewezen: "Afgewezen",
};

const AD_STATUS_LABEL: Record<string, string> = {
  nieuw: "Nieuw",
  in_behandeling: "In behandeling",
  afgerond: "Afgerond",
  afgewezen: "Afgewezen",
};

function fmt(iso: string) {
  return new Date(iso).toLocaleString("nl-NL", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function AdminDashboard() {
  const [tab, setTab] = useState<Tab>("meldingen");

  return (
    <div className="min-h-screen bg-paper-grain">
      <header className="sticky top-0 z-40 border-b border-border/60 bg-background/80 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-4">
          <Link to="/" className="flex items-center gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-primary">
              <IconLoop size={18} />
            </span>
            <span className="font-serif text-xl font-semibold tracking-tight">LocalLoop</span>
          </Link>
          <AuthNavButton />
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-5 py-8">
        <div className="flex items-center gap-2">
          <IconShield size={20} className="text-primary" />
          <h1 className="font-serif text-3xl">Admin</h1>
        </div>
        <p className="mt-2 text-sm text-muted-foreground">
          Meldingen van buren en advertentie-aanvragen van bedrijven.
        </p>

        <div className="mt-6 flex gap-2 border-b border-border">
          <TabButton active={tab === "meldingen"} onClick={() => setTab("meldingen")}>
            Meldingen
          </TabButton>
          <TabButton active={tab === "adverteren"} onClick={() => setTab("adverteren")}>
            Advertentie-aanvragen
          </TabButton>
        </div>

        <div className="mt-6">{tab === "meldingen" ? <ReportsPanel /> : <AdInquiriesPanel />}</div>
      </main>
    </div>
  );
}

function TabButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`-mb-px border-b-2 px-3 py-2.5 text-sm font-medium transition ${
        active
          ? "border-primary text-primary"
          : "border-transparent text-muted-foreground hover:text-foreground"
      }`}
    >
      {children}
    </button>
  );
}

function ReportsPanel() {
  const qc = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [savingId, setSavingId] = useState<string | null>(null);

  const {
    data: reports,
    isLoading,
    error,
  } = useQuery({
    queryKey: ["admin-reports", statusFilter],
    queryFn: async () =>
      listReports({
        data: statusFilter ? { status: statusFilter as never } : {},
      }),
  });

  async function handleStatusChange(id: string, status: string) {
    setSavingId(id);
    const result = await updateReportStatus({ data: { id, status: status as never } });
    setSavingId(null);
    if ("error" in result) {
      alert("Kon status niet bijwerken: " + result.error);
      return;
    }
    qc.invalidateQueries({ queryKey: ["admin-reports"] });
  }

  return (
    <div>
      <StatusFilterRow
        value={statusFilter}
        onChange={setStatusFilter}
        options={REPORT_STATUS_LABEL}
      />

      {isLoading ? (
        <p className="mt-4 text-sm text-muted-foreground">Laden…</p>
      ) : error ? (
        <p className="mt-4 text-sm text-destructive">{(error as Error).message}</p>
      ) : !reports || reports.length === 0 ? (
        <EmptyState text="Geen meldingen." />
      ) : (
        <ul className="mt-4 space-y-3">
          {reports.map((r) => (
            <li key={r.id} className="rounded-2xl border border-border bg-card p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs uppercase tracking-wide text-muted-foreground">
                    {r.target_type === "listing" ? "Advertentie" : "Gebruiker"}
                    <span>·</span>
                    <span>{fmt(r.created_at)}</span>
                  </div>
                  <div className="mt-1 text-sm font-medium text-foreground">{r.reason}</div>
                  {r.details ? (
                    <p className="mt-1 whitespace-pre-wrap text-sm text-muted-foreground">
                      {r.details}
                    </p>
                  ) : null}
                  <div className="mt-2 text-xs text-muted-foreground">
                    Gemeld door {r.reporter?.display_name ?? "onbekend"}
                    {r.target_type === "listing" && r.listing ? (
                      <>
                        {" "}
                        · advertentie:{" "}
                        <Link
                          to="/advertentie/$id"
                          params={{ id: r.listing.id }}
                          className="text-primary hover:underline"
                        >
                          {r.listing.title}
                        </Link>
                      </>
                    ) : null}
                    {r.target_type === "user" && r.reported ? (
                      <> · over: {r.reported.display_name ?? "onbekend"}</>
                    ) : null}
                  </div>
                </div>
                <select
                  value={r.status}
                  disabled={savingId === r.id}
                  onChange={(e) => handleStatusChange(r.id, e.target.value)}
                  className="rounded-lg border border-border bg-background px-2 py-1.5 text-xs font-medium outline-none focus:border-primary disabled:opacity-50"
                >
                  {Object.entries(REPORT_STATUS_LABEL).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function AdInquiriesPanel() {
  const qc = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [savingId, setSavingId] = useState<string | null>(null);

  const {
    data: inquiries,
    isLoading,
    error,
  } = useQuery({
    queryKey: ["admin-ad-inquiries", statusFilter],
    queryFn: async () =>
      listAdInquiries({
        data: statusFilter ? { status: statusFilter as never } : {},
      }),
  });

  async function handleStatusChange(id: string, status: string) {
    setSavingId(id);
    const result = await updateAdInquiryStatus({ data: { id, status: status as never } });
    setSavingId(null);
    if ("error" in result) {
      alert("Kon status niet bijwerken: " + result.error);
      return;
    }
    qc.invalidateQueries({ queryKey: ["admin-ad-inquiries"] });
  }

  return (
    <div>
      <StatusFilterRow value={statusFilter} onChange={setStatusFilter} options={AD_STATUS_LABEL} />

      {isLoading ? (
        <p className="mt-4 text-sm text-muted-foreground">Laden…</p>
      ) : error ? (
        <p className="mt-4 text-sm text-destructive">{(error as Error).message}</p>
      ) : !inquiries || inquiries.length === 0 ? (
        <EmptyState text="Geen advertentie-aanvragen." />
      ) : (
        <ul className="mt-4 space-y-3">
          {inquiries.map((i) => (
            <li key={i.id} className="rounded-2xl border border-border bg-card p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs uppercase tracking-wide text-muted-foreground">
                    {fmt(i.created_at)}
                  </div>
                  <div className="mt-1 text-sm font-medium text-foreground">
                    {i.company_name} — {i.contact_name}
                  </div>
                  <div className="mt-0.5 text-xs text-muted-foreground">
                    <a href={`mailto:${i.email}`} className="text-primary hover:underline">
                      {i.email}
                    </a>
                    {i.phone ? <> · {i.phone}</> : null}
                  </div>
                  <p className="mt-2 whitespace-pre-wrap text-sm text-foreground">{i.message}</p>
                </div>
                <select
                  value={i.status}
                  disabled={savingId === i.id}
                  onChange={(e) => handleStatusChange(i.id, e.target.value)}
                  className="rounded-lg border border-border bg-background px-2 py-1.5 text-xs font-medium outline-none focus:border-primary disabled:opacity-50"
                >
                  {Object.entries(AD_STATUS_LABEL).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function StatusFilterRow({
  value,
  onChange,
  options,
}: {
  value: string;
  onChange: (v: string) => void;
  options: Record<string, string>;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      <FilterChip active={value === ""} onClick={() => onChange("")}>
        Alles
      </FilterChip>
      {Object.entries(options).map(([v, label]) => (
        <FilterChip key={v} active={value === v} onClick={() => onChange(v)}>
          {label}
        </FilterChip>
      ))}
    </div>
  );
}

function FilterChip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
        active
          ? "border-primary bg-primary text-primary-foreground"
          : "border-border bg-card text-muted-foreground hover:border-primary/40"
      }`}
    >
      {children}
    </button>
  );
}

function EmptyState({ text }: { text: string }) {
  return (
    <div className="mt-4 rounded-2xl border border-dashed border-border bg-card p-10 text-center text-sm text-muted-foreground">
      {text}
    </div>
  );
}
