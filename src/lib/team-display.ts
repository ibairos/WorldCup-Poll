const CODE_TO_FLAG: Record<string, string> = {
  MX: "🇲🇽",
  ZA: "🇿🇦",
  KR: "🇰🇷",
  CZ: "🇨🇿",
  CA: "🇨🇦",
  BA: "🇧🇦",
  QA: "🇶🇦",
  CH: "🇨🇭",
  BR: "🇧🇷",
  MA: "🇲🇦",
  HT: "🇭🇹",
  SCO: "🏴󠁧󠁢󠁳󠁣󠁴󠁿",
  US: "🇺🇸",
  PY: "🇵🇾",
  AU: "🇦🇺",
  TR: "🇹🇷",
  DE: "🇩🇪",
  CW: "🇨🇼",
  CI: "🇨🇮",
  EC: "🇪🇨",
  NL: "🇳🇱",
  JP: "🇯🇵",
  SE: "🇸🇪",
  TN: "🇹🇳",
  BE: "🇧🇪",
  EG: "🇪🇬",
  IR: "🇮🇷",
  NZ: "🇳🇿",
  ES: "🇪🇸",
  CV: "🇨🇻",
  SA: "🇸🇦",
  UY: "🇺🇾",
  FR: "🇫🇷",
  SN: "🇸🇳",
  IQ: "🇮🇶",
  NO: "🇳🇴",
  AR: "🇦🇷",
  DZ: "🇩🇿",
  AT: "🇦🇹",
  JO: "🇯🇴",
  PT: "🇵🇹",
  CD: "🇨🇩",
  UZ: "🇺🇿",
  CO: "🇨🇴",
  ENG: "🏴󠁧󠁢󠁥󠁮󠁧󠁿",
  HR: "🇭🇷",
  GH: "🇬🇭",
  PA: "🇵🇦",
};

export function getTeamFlag(code: string): string {
  return CODE_TO_FLAG[code] ?? "";
}

export function teamDisplayName(name: string, code: string): string {
  const flag = getTeamFlag(code);
  return flag ? `${flag} ${name}` : name;
}

export function teamShortName(name: string, code: string): string {
  const flag = getTeamFlag(code);
  return flag ? `${flag} ${code}` : code;
}

export function translatePlaceholder(
  raw: string,
  t: (key: string, values?: Record<string, string>) => string,
): string {
  let match;
  if ((match = /^Winner Group (.+)$/.exec(raw))) {
    return t("winnerGroup", { letter: match[1] });
  }
  if ((match = /^Runner-up Group (.+)$/.exec(raw))) {
    return t("runnerUpGroup", { letter: match[1] });
  }
  if ((match = /^3rd Group (.+)$/.exec(raw))) {
    return t("thirdGroup", { groups: match[1] });
  }
  if ((match = /^Winner Match (\d+)$/.exec(raw))) {
    return t("winnerMatch", { number: match[1] });
  }
  if ((match = /^Loser Match (\d+)$/.exec(raw))) {
    return t("loserMatch", { number: match[1] });
  }
  return raw;
}
