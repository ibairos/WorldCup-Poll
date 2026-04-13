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
