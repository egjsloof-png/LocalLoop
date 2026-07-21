import { IconSpark } from "@/components/icons";

type Props = { size?: "sm" | "md" };

export function UrgentBadge({ size = "sm" }: Props) {
  const cls =
    size === "md"
      ? "gap-1.5 px-3 py-1 text-xs"
      : "gap-1 px-2 py-0.5 text-[10px]";
  return (
    <span
      className={`inline-flex items-center rounded-full bg-orange-500 font-semibold uppercase tracking-wider text-white shadow-soft ${cls}`}
    >
      <IconSpark size={size === "md" ? 12 : 10} />
      Noodklus
    </span>
  );
}
