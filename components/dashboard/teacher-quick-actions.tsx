import Link from "next/link";
import { Mail, Save, SquarePen } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import type { TeacherGroupCard } from "@/server/modules/dashboard/dashboard.types";

interface TeacherQuickActionsProps {
  /** The user's tutored groups, ordered — the first one is the action target. */
  tutoredGroups: TeacherGroupCard[];
}

/**
 * Entry points into the (first) tutored group's existing per-group screens —
 * no duplicated logic. Renders nothing when the user tutors no group, since
 * there is nothing to act on.
 */
export function TeacherQuickActions({ tutoredGroups }: TeacherQuickActionsProps) {
  const target = tutoredGroups[0];
  if (!target) return null;

  return (
    <div className="flex flex-wrap gap-2">
      <Link
        href={`/groups/${target.groupId}?tab=avaluacio`}
        className={buttonVariants({ variant: "outline" })}
      >
        <SquarePen className="size-4" />
        Obre l&apos;avaluació
      </Link>
      <Link
        href={`/groups/${target.groupId}?tab=feedback`}
        className={buttonVariants({ variant: "outline" })}
      >
        <Mail className="size-4" />
        Envia feedback
      </Link>
      <Link
        href={`/groups/${target.groupId}?tab=avaluacio`}
        className={buttonVariants({ variant: "outline" })}
      >
        <Save className="size-4" />
        Guarda una foto
      </Link>
    </div>
  );
}
