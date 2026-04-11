"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import { Loader2, Trash2, ExternalLink } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { deleteLeagueAction } from "@/app/poll/admin/actions";

interface LeagueAdminCardProps {
  league: {
    id: string;
    name: string;
    memberCount: number;
  };
}

export function LeagueAdminCard({ league }: LeagueAdminCardProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  function handleDelete() {
    startTransition(async () => {
      const result = await deleteLeagueAction({ leagueId: league.id });
      if (result.error) {
        toast.error(result.error);
      } else {
        toast.success(`League "${league.name}" deleted.`);
        setOpen(false);
        router.refresh();
      }
    });
  }

  return (
    <div className="flex items-center justify-between rounded-md border border-border p-3">
      <div className="flex items-center gap-3">
        <span className="text-sm font-medium">{league.name}</span>
        <Badge variant="secondary">{league.memberCount} members</Badge>
      </div>
      <div className="flex items-center gap-2">
        <Link
          href={`/poll/leagues/${league.id}`}
          className="text-xs text-muted-foreground hover:text-foreground"
        >
          <ExternalLink className="size-3.5" />
        </Link>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger render={<Button variant="ghost" size="icon-sm" aria-label="Delete league" />}>
            <Trash2 className="size-3.5 text-destructive" />
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Delete league?</DialogTitle>
              <DialogDescription>
                Are you sure you want to delete <strong>{league.name}</strong>?{" "}
                This will remove all memberships and predictions for this league.
                This action cannot be undone.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="outline" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button variant="destructive" onClick={handleDelete} disabled={isPending}>
                {isPending ? (
                  <>
                    <Loader2 className="mr-2 size-4 animate-spin" />
                    Deleting…
                  </>
                ) : (
                  "Delete League"
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}
