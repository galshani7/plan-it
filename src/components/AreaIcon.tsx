import { Briefcase, Folder, GraduationCap, House, type LucideProps } from "lucide-react";
import type { Area } from "@/types";

const ICONS = {
  "graduation-cap": GraduationCap,
  briefcase: Briefcase,
  house: House,
  folder: Folder,
} as const;

export function AreaIcon({ icon, ...props }: { icon: Area["icon"] } & LucideProps) {
  const Icon = ICONS[icon] ?? Folder;
  return <Icon aria-hidden {...props} />;
}
