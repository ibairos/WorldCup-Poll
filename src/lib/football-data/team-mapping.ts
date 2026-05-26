// ─── football-data.org Team → Our Team Code Mapping ────
// Maps football-data.org team identifiers (TLA 3-letter code or full name)
// to our DB Team.code values.
//
// Strategy:
// 1. Prefer matching by TLA (most stable, ISO-like codes)
// 2. Fall back to full name match if TLA is missing or unmapped
//
// If a team can't be mapped, the bootstrap logs a warning and skips that fixture.
// Update this file if API responses include new variants.

const TLA_TO_CODE: Record<string, string> = {
  // Group A
  MEX: "MX",
  RSA: "ZA",
  KOR: "KR",
  CZE: "CZ",
  // Group B
  CAN: "CA",
  BIH: "BA",
  QAT: "QA",
  SUI: "CH",
  // Group C
  BRA: "BR",
  MAR: "MA",
  HAI: "HT",
  SCO: "SCO",
  // Group D
  USA: "US",
  PAR: "PY",
  AUS: "AU",
  TUR: "TR",
  // Group E
  GER: "DE",
  CUW: "CW",
  CIV: "CI",
  ECU: "EC",
  // Group F
  NED: "NL",
  JPN: "JP",
  SWE: "SE",
  TUN: "TN",
  // Group G
  BEL: "BE",
  EGY: "EG",
  IRN: "IR",
  NZL: "NZ",
  // Group H
  ESP: "ES",
  CPV: "CV",
  KSA: "SA",
  URU: "UY",
  // Group I
  FRA: "FR",
  SEN: "SN",
  IRQ: "IQ",
  NOR: "NO",
  // Group J
  ARG: "AR",
  ALG: "DZ",
  AUT: "AT",
  JOR: "JO",
  // Group K
  POR: "PT",
  COD: "CD",
  UZB: "UZ",
  COL: "CO",
  // Group L
  ENG: "ENG",
  CRO: "HR",
  GHA: "GH",
  PAN: "PA",
};

const NAME_TO_CODE: Record<string, string> = {
  // Group A
  Mexico: "MX",
  "South Africa": "ZA",
  "South Korea": "KR",
  "Korea Republic": "KR",
  "Czech Republic": "CZ",
  Czechia: "CZ",
  // Group B
  Canada: "CA",
  "Bosnia and Herzegovina": "BA",
  "Bosnia-Herzegovina": "BA",
  Qatar: "QA",
  Switzerland: "CH",
  // Group C
  Brazil: "BR",
  Morocco: "MA",
  Haiti: "HT",
  Scotland: "SCO",
  // Group D
  "United States": "US",
  USA: "US",
  Paraguay: "PY",
  Australia: "AU",
  Turkey: "TR",
  Türkiye: "TR",
  Turkiye: "TR",
  // Group E
  Germany: "DE",
  Curaçao: "CW",
  Curacao: "CW",
  "Ivory Coast": "CI",
  "Côte d'Ivoire": "CI",
  "Cote d'Ivoire": "CI",
  Ecuador: "EC",
  // Group F
  Netherlands: "NL",
  Japan: "JP",
  Sweden: "SE",
  Tunisia: "TN",
  // Group G
  Belgium: "BE",
  Egypt: "EG",
  "Iran, Islamic Republic of": "IR",
  Iran: "IR",
  "New Zealand": "NZ",
  // Group H
  Spain: "ES",
  "Cape Verde": "CV",
  "Cabo Verde": "CV",
  "Saudi Arabia": "SA",
  Uruguay: "UY",
  // Group I
  France: "FR",
  Senegal: "SN",
  Iraq: "IQ",
  Norway: "NO",
  // Group J
  Argentina: "AR",
  Algeria: "DZ",
  Austria: "AT",
  Jordan: "JO",
  // Group K
  Portugal: "PT",
  "DR Congo": "CD",
  "Congo DR": "CD",
  "Democratic Republic of the Congo": "CD",
  Uzbekistan: "UZ",
  Colombia: "CO",
  // Group L
  England: "ENG",
  Croatia: "HR",
  Ghana: "GH",
  Panama: "PA",
};

export function fdTeamToCode(
  team: { tla?: string | null; name?: string | null; shortName?: string | null }
): string | null {
  if (team.tla && TLA_TO_CODE[team.tla]) return TLA_TO_CODE[team.tla];
  if (team.name && NAME_TO_CODE[team.name]) return NAME_TO_CODE[team.name];
  if (team.shortName && NAME_TO_CODE[team.shortName]) return NAME_TO_CODE[team.shortName];
  return null;
}
