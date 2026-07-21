import { IconShield, IconSpark } from "@/components/icons";

export type VerificationLevel = "none" | "phone" | "ideal" | "full";

export function computeLevel(p: {
  phone_verified_at: string | null;
  ideal_verified_at: string | null;
}): VerificationLevel {
  if (p.phone_verified_at && p.ideal_verified_at) return "full";
  if (p.ideal_verified_at) return "ideal";
  if (p.phone_verified_at) return "phone";
  return "none";
}

const LABELS: Record<VerificationLevel, { label: string; tone: string; icon: "shield" | "spark" }> = {
  none: { label: "Niet geverifieerd", tone: "bg-muted text-muted-foreground", icon: "shield" },
  phone: { label: "Telefoon geverifieerd", tone: "bg-secondary/20 text-secondary-foreground", icon: "shield" },
  ideal: { label: "Identiteit via iDEAL", tone: "bg-secondary/25 text-secondary-foreground", icon: "shield" },
  full: { label: "Geverifieerde buur", tone: "bg-primary/15 text-primary", icon: "spark" },
};

export function VerifiedBadge({
  level,
  size = "sm",
  hideNone = true,
}: {
  level: VerificationLevel;
  size?: "sm" | "md";
  hideNone?: boolean;
}) {
  if (level === "none" && hideNone) return null;
  const spec = LABELS[level];
  const iconSize = size === "md" ? 14 : 12;
  const pad = size === "md" ? "px-3 py-1 text-xs" : "px-2 py-0.5 text-[11px]";
  const Icon = spec.icon === "spark" ? IconSpark : IconShield;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full font-medium ${pad} ${spec.tone}`}
      title={spec.label}
    >
      <Icon size={iconSize} />
      {spec.label}
    </span>
  );
}
