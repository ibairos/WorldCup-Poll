"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { Link } from "@/i18n/navigation";
import { Loader2, Trash2, ExternalLink } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { deleteLeagueAction } from "@/app/[locale]/poll/admin/actions";

interface LeagueAdminCardProps {
  league: { id: string; name: string; memberCount: number };
}

export function LeagueAdminCard({ league }: LeagueAdminCardProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const t = useTranslations("admin");
  const te = useTranslations("errors");
  const tc = useTranslations("common");

  function handleDelete() {
    startTransition(async () => {
      const result = await deleteLeagueAction({ leagueId: league.id });
      if (result.error) {
        toast.error(te(result.error));
      } else {
        toast.success(t("leagueDeleted", { league: league.name }));
        setOpen(false);
        router.refresh();
      }
    });
  }

  return (
    <div className="flex items-center justify-between rounded-md border border-border p-3">
      <div className="flex items-center gap-3">
        <span className="text-sm font-medium">{league.name}</span>
        <Badge variant="secondary">{tc("members", { count: league.memberCount })}</Badge>
      </div>
      <div className="flex items-center gap-2">
        <Link href={`/poll/leagues/${league.id}`} className="text-xs text-muted-foreground hover:text-foreground">
          <ExternalLink className="size-3.5" />
        </Link>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger render={<Button variant="ghost" size="icon-sm" aria-label={t("deleteLeague")} />}>
            <Trash2 className="size-3.5 text-destructive" />
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{t("deleteLeagueTitle")}</DialogTitle>
              <DialogDescription>
                {t("deleteLeagueDescription", { league: league.name })}
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="outline" onClick={() => setOpen(false)}>{tc("cancel")}</Button>
              <Button variant="destructive" onClick={handleDelete} disabled={isPending}>
                {isPending ? (<><Loader2 className="mr-2 size-4 animate-spin" />{t("deleting")}</>) : t("deleteLeagueButton")}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}
