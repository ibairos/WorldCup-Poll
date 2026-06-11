"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { Copy, Link2, Loader2, Trash2, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatMadridDate } from "@/lib/utils";

import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import {
  generateInviteLinkAction,
  revokeInviteLinkAction,
  getInviteLinksAction,
} from "@/app/[locale]/poll/leagues/invite-actions";

type InviteLink = {
  id: string;
  token: string;
  maxUses: number | null;
  useCount: number;
  expiresAt: Date | null;
  createdAt: Date;
};

interface InviteLinkManagerProps {
  leagueId: string;
  leagueName: string;
}

export function InviteLinkManager({ leagueId, leagueName }: InviteLinkManagerProps) {
  const [open, setOpen] = useState(false);
  const [links, setLinks] = useState<InviteLink[]>([]);
  const [loadingLinks, setLoadingLinks] = useState(false);
  const [generatedUrl, setGeneratedUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [maxUses, setMaxUses] = useState("");
  const [expiresInDays, setExpiresInDays] = useState("");
  const [isPending, startTransition] = useTransition();
  const t = useTranslations("admin");
  const te = useTranslations("errors");

  async function loadLinks() {
    setLoadingLinks(true);
    try {
      const result = await getInviteLinksAction(leagueId);
      setLinks(result);
    } catch {
      toast.error(te("UNKNOWN_ERROR"));
    } finally {
      setLoadingLinks(false);
    }
  }

  function handleOpen(isOpen: boolean) {
    setOpen(isOpen);
    if (isOpen) {
      setGeneratedUrl(null);
      setCopied(false);
      setMaxUses("");
      setExpiresInDays("");
      loadLinks();
    }
  }

  function handleGenerate() {
    startTransition(async () => {
      const data: { leagueId: string; maxUses?: number; expiresInDays?: number } = { leagueId };
      if (maxUses) data.maxUses = parseInt(maxUses, 10);
      if (expiresInDays) data.expiresInDays = parseInt(expiresInDays, 10);

      const result = await generateInviteLinkAction(data);
      if (result.error) {
        toast.error(te(result.error));
      } else if (result.token) {
        const url = `${window.location.origin}/join/${result.token}`;
        setGeneratedUrl(url);
        setCopied(false);
        toast.success(t("inviteLinkGenerated"));
        loadLinks();
      }
    });
  }

  function handleCopy() {
    if (generatedUrl) {
      navigator.clipboard.writeText(generatedUrl);
      setCopied(true);
      toast.success(t("inviteLinkCopied"));
      setTimeout(() => setCopied(false), 2000);
    }
  }

  function handleRevoke(linkId: string) {
    startTransition(async () => {
      const result = await revokeInviteLinkAction({ inviteLinkId: linkId });
      if (result.error) {
        toast.error(te(result.error));
      } else {
        toast.success(t("inviteLinkRevoked"));
        setLinks((prev) => prev.filter((l) => l.id !== linkId));
      }
    });
  }

  function copyLinkUrl(token: string) {
    const url = `${window.location.origin}/join/${token}`;
    navigator.clipboard.writeText(url);
    toast.success(t("inviteLinkCopied"));
  }

  return (
    <Dialog open={open} onOpenChange={handleOpen}>
      <DialogTrigger render={
        <Button variant="ghost" size="icon-sm" aria-label={t("inviteLinks")}>
          <Link2 className="size-3.5" />
        </Button>
      } />
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t("inviteLinksTitle", { league: leagueName })}</DialogTitle>
          <DialogDescription>{t("inviteLinksDescription")}</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-3 rounded-md border border-border p-3">
            <p className="text-sm font-medium">{t("generateNewLink")}</p>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="maxUses" className="text-xs">{t("maxUses")}</Label>
                <Input
                  id="maxUses"
                  type="number"
                  min="1"
                  placeholder={t("unlimited")}
                  value={maxUses}
                  onChange={(e) => setMaxUses(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="expiresInDays" className="text-xs">{t("expiresInDays")}</Label>
                <Input
                  id="expiresInDays"
                  type="number"
                  min="1"
                  max="365"
                  placeholder={t("never")}
                  value={expiresInDays}
                  onChange={(e) => setExpiresInDays(e.target.value)}
                />
              </div>
            </div>
            <Button onClick={handleGenerate} disabled={isPending} size="sm" className="w-full">
              {isPending ? (
                <><Loader2 className="mr-2 size-4 animate-spin" />{t("generating")}</>
              ) : (
                t("generateLink")
              )}
            </Button>
          </div>

          {generatedUrl && (
            <div className="space-y-2 rounded-md border border-green-200 bg-green-50 p-3 dark:border-green-800 dark:bg-green-950/30">
              <p className="text-sm font-medium text-green-700 dark:text-green-400">
                {t("linkReady")}
              </p>
              <div className="flex gap-2">
                <Input
                  value={generatedUrl}
                  readOnly
                  className="text-xs"
                />
                <Button variant="outline" size="sm" onClick={handleCopy}>
                  {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
                </Button>
              </div>
            </div>
          )}

          <div className="space-y-2">
            <p className="text-sm font-medium">{t("activeLinks")}</p>
            {loadingLinks ? (
              <div className="flex justify-center py-4">
                <Loader2 className="size-4 animate-spin text-muted-foreground" />
              </div>
            ) : links.length === 0 ? (
              <p className="text-xs text-muted-foreground">{t("noActiveLinks")}</p>
            ) : (
              <div className="space-y-1.5">
                {links.map((link) => (
                  <div
                    key={link.id}
                    className="flex items-center justify-between rounded-md border border-border px-3 py-2 text-xs"
                  >
                    <div className="flex flex-col gap-0.5">
                      <span className="font-mono text-muted-foreground">
                        ...{link.token.slice(-8)}
                      </span>
                      <span className="text-muted-foreground">
                        {link.maxUses
                          ? t("usesCount", { used: link.useCount, max: link.maxUses })
                          : t("usesUnlimited", { used: link.useCount })}
                        {link.expiresAt &&
                          ` · ${t("expiresOn", { date: formatMadridDate(link.expiresAt, { day: "numeric", month: "short", year: "numeric" }) })}`}
                      </span>
                    </div>

                    <div className="flex gap-1">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => copyLinkUrl(link.token)}
                        aria-label={t("copyLink")}
                      >
                        <Copy className="size-3" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => handleRevoke(link.id)}
                        disabled={isPending}
                        aria-label={t("revokeLink")}
                      >
                        <Trash2 className="size-3 text-destructive" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>{t("done")}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
