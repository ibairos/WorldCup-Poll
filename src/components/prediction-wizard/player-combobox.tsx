"use client";

import { useState } from "react";
import { Check, ChevronsUpDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import type { PlayerData } from "./types";

interface PlayerComboboxProps {
  players: PlayerData[];
  value: string;
  onSelect: (playerId: string) => void;
  placeholder?: string;
}

export function PlayerCombobox({
  players,
  value,
  onSelect,
  placeholder = "Select a player...",
}: PlayerComboboxProps) {
  const [open, setOpen] = useState(false);

  const selectedPlayer = players.find((p) => p.id === value);

  const teamGroups = new Map<string, PlayerData[]>();
  for (const p of players) {
    const key = p.team.code;
    if (!teamGroups.has(key)) teamGroups.set(key, []);
    teamGroups.get(key)!.push(p);
  }

  const sortedTeams = Array.from(teamGroups.entries()).sort(([a], [b]) => a.localeCompare(b));

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            variant="outline"
            role="combobox"
            aria-expanded={open}
            className="w-full justify-between text-sm font-normal"
          />
        }
      >
        {selectedPlayer
          ? `${selectedPlayer.name} (${selectedPlayer.team.code})`
          : placeholder}
        <ChevronsUpDown className="ml-2 size-4 shrink-0 opacity-50" />
      </PopoverTrigger>
      <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
        <Command>
          <CommandInput placeholder="Search player or team..." />
          <CommandList>
            <CommandEmpty>No player found.</CommandEmpty>
            {sortedTeams.map(([teamCode, teamPlayers]) => (
              <CommandGroup key={teamCode} heading={teamCode}>
                {teamPlayers.map((player) => (
                  <CommandItem
                    key={player.id}
                    value={`${player.name} ${player.team.code}`}
                    onSelect={() => {
                      onSelect(player.id === value ? "" : player.id);
                      setOpen(false);
                    }}
                    data-checked={value === player.id}
                  >
                    <Check
                      className={cn(
                        "mr-2 size-4",
                        value === player.id ? "opacity-100" : "opacity-0"
                      )}
                    />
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
