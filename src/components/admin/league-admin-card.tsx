"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { Link } from "@/i18n/navigation";
import { Loader2, Trash2, ExternalLink, ChevronDown, ChevronUp, UserMinus, Shield, ShieldPlus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { deleteLeagueAction, getLeagueMembersAction, kickMemberAction, promoteMemberAction } from "@/app/[locale]/poll/admin/actions";
import { InviteLinkManager } from "@/components/admin/invite-link-manager";

interface LeagueAdminCardProps {
  league: { id: string; name: string; memberCount: number };
}

type Member = {
  id: string;
  displayName: string;
  role: string;
  user: { email: string | null };
};

export function LeagueAdminCard({ league }: LeagueAdminCardProps) {
  const router = useRouter();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [members, setMembers] = useState<Member[]>([]);
  const [loadingMembers, setLoadingMembers] = useState(false);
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
        setDeleteOpen(false);
        router.refresh();
      }
    });
  }

  async function handleToggleMembers() {
    if (expanded) {
      setExpanded(false);
      return;
    }

    setLoadingMembers(true);
    try {
      const result = await getLeagueMembersAction(league.id);
      setMembers(result);
      setExpanded(true);
    } catch {
      toast.error(te("UNKNOWN_ERROR"));
    } finally {
      setLoadingMembers(false);
    }
  }

  return (
    <div className="rounded-md border border-border">
      <div className="flex items-center justify-between p-3">
        <div className="flex items-center gap-3">
          <span className="text-sm font-medium">{league.name}</span>
          <Badge variant="secondary">{tc("members", { count: league.memberCount })}</Badge>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={handleToggleMembers}
            disabled={loadingMembers}
            aria-label={t("manageMembers")}
          >
            {loadingMembers ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : expanded ? (
              <ChevronUp className="size-3.5" />
            ) : (
              <ChevronDown className="size-3.5" />
            )}
          </Button>
          <InviteLinkManager leagueId={league.id} leagueName={league.name} />
          <Link href={`/poll/leagues/${league.id}`} className="text-xs text-muted-foreground hover:text-foreground">
            <ExternalLink className="size-3.5" />
          </Link>
          <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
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
                <Button variant="outline" onClick={() => setDeleteOpen(false)}>{tc("cancel")}</Button>
                <Button variant="destructive" onClick={handleDelete} disabled={isPending}>
                  {isPending ? (<><Loader2 className="mr-2 size-4 animate-spin" />{t("deleting")}</>) : t("deleteLeagueButton")}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {expanded && (
        <div className="border-t border-border px-3 py-2">
          <p className="mb-2 text-xs font-medium text-muted-foreground">{t("manageMembers")}</p>
          {members.length === 0 ? (
            <p className="text-xs text-muted-foreground">{t("noMembers")}</p>
          ) : (
            <div className="space-y-1">
              {members.map((member) => (
                <MemberRow
                  key={member.id}
                  member={member}
                  leagueName={league.name}
                  onKicked={(id) => setMembers((prev) => prev.filter((m) => m.id !== id))}
                  onPromoted={(id) => setMembers((prev) => prev.map((m) => m.id === id ? { ...m, role: "ADMIN" } : m))}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function MemberRow({
  member,
  leagueName,
  onKicked,
  onPromoted,
}: {
  member: Member;
  leagueName: string;
  onKicked: (id: string) => void;
  onPromoted: (id: string) => void;
}) {
  const [kickOpen, setKickOpen] = useState(false);
  const [promoteOpen, setPromoteOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const t = useTranslations("admin");
  const te = useTranslations("errors");
  const tc = useTranslations("common");

  function handleKick() {
    startTransition(async () => {
      const result = await kickMemberAction({ membershipId: member.id });
      if (result.error) {
        toast.error(te(result.error));
      } else {
        toast.success(t("memberKicked", { member: member.displayName, league: leagueName }));
        setKickOpen(false);
        onKicked(member.id);
      }
    });
  }

  function handlePromote() {
    startTransition(async () => {
      const result = await promoteMemberAction({ membershipId: member.id });
      if (result.error) {
        toast.error(te(result.error));
      } else {
        toast.success(t("memberPromoted", { member: member.displayName, league: leagueName }));
        setPromoteOpen(false);
        onPromoted(member.id);
      }
    });
  }

  const isAdmin = member.role === "ADMIN";

  return (
    <div className="flex items-center justify-between rounded px-2 py-1.5 text-sm hover:bg-muted/50">
      <div className="flex items-center gap-2">
        {isAdmin && <Shield className="size-3 text-muted-foreground" />}
        <span>{member.displayName}</span>
        {member.user.email && (
          <span className="text-xs text-muted-foreground">({member.user.email})</span>
        )}
      </div>
      {!isAdmin && (
        <div className="flex gap-1">
          <Dialog open={promoteOpen} onOpenChange={setPromoteOpen}>
            <DialogTrigger render={
              <Button variant="ghost" size="icon-sm" aria-label={t("promoteMember")}>
                <ShieldPlus className="size-3.5 text-primary" />
              </Button>
            } />
            <DialogContent>
              <DialogHeader>
                <DialogTitle>{t("promoteMemberTitle")}</DialogTitle>
                <DialogDescription>
                  {t("promoteMemberDescription", { member: member.displayName, league: leagueName })}
                </DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <Button variant="outline" onClick={() => setPromoteOpen(false)}>{tc("cancel")}</Button>
                <Button onClick={handlePromote} disabled={isPending}>
                  {isPending ? (<><Loader2 className="mr-2 size-4 animate-spin" />{t("promoting")}</>) : t("promoteMemberButton")}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
          <Dialog open={kickOpen} onOpenChange={setKickOpen}>
            <DialogTrigger render={
              <Button variant="ghost" size="icon-sm" aria-label={t("kickMember")}>
                <UserMinus className="size-3.5 text-destructive" />
              </Button>
            } />
            <DialogContent>
              <DialogHeader>
                <DialogTitle>{t("kickMemberTitle")}</DialogTitle>
                <DialogDescription>
                  {t("kickMemberDescription", { member: member.displayName, league: leagueName })}{" "}
                  <strong className="text-destructive">{t("kickMemberWarning")}</strong>
                </DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <Button variant="outline" onClick={() => setKickOpen(false)}>{tc("cancel")}</Button>
                <Button variant="destructive" onClick={handleKick} disabled={isPending}>
                  {isPending ? (<><Loader2 className="mr-2 size-4 animate-spin" />{t("kicking")}</>) : t("kickMemberButton")}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      )}
    </div>
  );
}
