import Link from "next/link";
import { Download, Upload, UserPlus, UsersRound } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";

/**
 * Entry points into existing admin screens/endpoints — no duplicated logic,
 * just navigation (and one direct file download).
 */
export function QuickActions() {
  return (
    <div className="flex flex-wrap gap-2">
      <Link href="/admin/users" className={buttonVariants({ variant: "outline" })}>
        <UserPlus className="size-4" />
        Nou usuari
      </Link>
      <Link href="/admin/users" className={buttonVariants({ variant: "outline" })}>
        <Upload className="size-4" />
        Importa d&apos;ieduca
      </Link>
      <a href="/api/admin/evaluation-backup" className={buttonVariants({ variant: "outline" })}>
        <Download className="size-4" />
        Descarrega còpia de seguretat
      </a>
      <Link href="/admin/groups" className={buttonVariants({ variant: "outline" })}>
        <UsersRound className="size-4" />
        Gestiona grups
      </Link>
    </div>
  );
}
