"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Check, ChevronsUpDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { teamDisplayName } from "@/lib/team-display";
import type { PlayerData } from "./types";

interface PlayerComboboxProps {
  players: PlayerData[];
  value: string;
  onSelect: (playerId: string) => void;
  disabled?: boolean;
}

export function PlayerCombobox({ players, value, onSelect, disabled = false }: PlayerComboboxProps) {
  const [open, setOpen] = useState(false);
  const t = useTranslations("wizard");
  const tTeams = useTranslations("teams");

  const selectedPlayer = players.find((p) => p.id === value);

  const teamGroups = new Map<string, { name: string; code: string; players: PlayerData[] }>();
  for (const p of players) {
    const key = p.team.code;
    if (!teamGroups.has(key)) teamGroups.set(key, { name: p.team.name, code: p.team.code, players: [] });
    teamGroups.get(key)!.players.push(p);
  }

  const sortedTeams = Array.from(teamGroups.values()).sort((a, b) => a.name.localeCompare(b.name));

  return (
    <Popover open={disabled ? false : open} onOpenChange={(next) => { if (!disabled) setOpen(next); }}>
      <PopoverTrigger
        render={
          <Button variant="outline" role="combobox" aria-expanded={open} disabled={disabled} className="w-full justify-between text-sm font-normal" />
        }
      >
        {selectedPlayer
          ? `${selectedPlayer.name} (${teamDisplayName(tTeams(selectedPlayer.team.code), selectedPlayer.team.code)})`
          : t("searchPlayer")}
        <ChevronsUpDown className="ml-2 size-4 shrink-0 opacity-50" />
      </PopoverTrigger>
      <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
        <Command>
          <CommandInput placeholder={t("searchPlayerOrTeam")} />
          <CommandList>
            <CommandEmpty>{t("noPlayerFound")}</CommandEmpty>
            {sortedTeams.map((teamGroup) => (
              <CommandGroup key={teamGroup.code} heading={teamDisplayName(tTeams(teamGroup.code), teamGroup.code)}>
                {teamGroup.players.map((player) => (
                  <CommandItem
                    key={player.id}
                    value={`${player.name} ${player.team.name} ${player.team.code}`}
                    onSelect={() => { onSelect(player.id === value ? "" : player.id); setOpen(false); }}
                    data-checked={value === player.id}
                  >
                    <Check className={cn("mr-2 size-4", value === player.id ? "opacity-100" : "opacity-0")} />
                    <span>{player.name}</span>
                    <span className="ml-auto text-xs text-muted-foreground">#{player.number}</span>
                  </CommandItem>
                ))}
              </CommandGroup>
            ))}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
