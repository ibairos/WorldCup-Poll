// ─── API-Football Team Name → Our Team Code Mapping ────
// Static mapping from API-Football team names to our DB Team.code values.
// API-Football uses its own naming for national teams — this map bridges
// between their names and our internal codes.
//
// If the API returns a name not in this map, we log a warning and skip.
// This map should be validated against the actual API response during bootstrap.

const API_TEAM_NAME_TO_CODE: Record<string, string> = {
  // Group A
  "Mexico": "MX",
  "South Africa": "ZA",
  "South Korea": "KR",
  "Czech Republic": "CZ",
  // Group B
  "Canada": "CA",
  "Bosnia and Herzegovina": "BA",
  "Bosnia And Herzegovina": "BA",
  "Qatar": "QA",
  "Switzerland": "CH",
  // Group C
  "Brazil": "BR",
  "Morocco": "MA",
  "Haiti": "HT",
  "Scotland": "SCO",
  // Group D
  "United States": "US",
  "USA": "US",
  "Paraguay": "PY",
  "Australia": "AU",
  "Turkey": "TR",
  // Group E
  "Germany": "DE",
  "Curaçao": "CW",
  "Curacao": "CW",
  "Ivory Coast": "CI",
  "Cote D'Ivoire": "CI",
  "Cote d'Ivoire": "CI",
  "Ecuador": "EC",
  // Group F
  "Netherlands": "NL",
  "Japan": "JP",
  "Sweden": "SE",
  "Tunisia": "TN",
  // Group G
  "Belgium": "BE",
  "Egypt": "EG",
  "Iran": "IR",
  "New Zealand": "NZ",
  // Group H
  "Spain": "ES",
  "Cape Verde": "CV",
  "Cape Verde Islands": "CV",
  "Saudi Arabia": "SA",
  "Uruguay": "UY",
  // Group I
  "France": "FR",
  "Senegal": "SN",
  "Iraq": "IQ",
  "Norway": "NO",
  // Group J
  "Argentina": "AR",
  "Algeria": "DZ",
  "Austria": "AT",
  "Jordan": "JO",
  // Group K
  "Portugal": "PT",
  "DR Congo": "CD",
  "Congo DR": "CD",
  "Congo": "CD",
  "Uzbekistan": "UZ",
  "Colombia": "CO",
  // Group L
  "England": "ENG",
  "Croatia": "HR",
  "Ghana": "GH",
  "Panama": "PA",
};

export function apiTeamNameToCode(apiTeamName: string): string | null {
  return API_TEAM_NAME_TO_CODE[apiTeamName] ?? null;
}

export function getAllMappedTeamNames(): string[] {
  return Object.keys(API_TEAM_NAME_TO_CODE);
}
