export interface BracketMatch {
  id: string;
  matchNumber: number;
  stage: string;
  homeTeamId: string | null;
  awayTeamId: string | null;
  placeholderHome: string | null;
  placeholderAway: string | null;
  homeScore?: number | null;
  awayScore?: number | null;
  homePenaltyScore?: number | null;
  awayPenaltyScore?: number | null;
  advancingTeamId?: string | null;
}

export interface BracketNode {
  match: BracketMatch;
  homeSource: BracketNode | null;
  awaySource: BracketNode | null;
}

export interface BracketData {
  leftR32: BracketMatch[];
  leftR16: BracketMatch[];
  leftQF: BracketMatch[];
  leftSF: BracketMatch;
  rightR32: BracketMatch[];
  rightR16: BracketMatch[];
  rightQF: BracketMatch[];
  rightSF: BracketMatch;
  final: BracketMatch;
  thirdPlace: BracketMatch | null;
}

export interface LinearBracketRound<T extends BracketMatch = BracketMatch> {
  stage: string;
  label: string;
  matches: T[];
}

export interface LinearBracketData<T extends BracketMatch = BracketMatch> {
  rounds: LinearBracketRound<T>[];
  thirdPlace: T | null;
}

function parseMatchNumber(placeholder: string | null): number | null {
  if (!placeholder) return null;
  const winnerMatch = /^Winner Match (\d+)$/i.exec(placeholder);
  if (winnerMatch) return parseInt(winnerMatch[1]);
  const loserMatch = /^Loser Match (\d+)$/i.exec(placeholder);
  if (loserMatch) return parseInt(loserMatch[1]);
  return null;
}

export function buildBracketData<T extends BracketMatch>(knockoutMatches: T[]): BracketData & {
  leftR32: T[];
  leftR16: T[];
  leftQF: T[];
  leftSF: T;
  rightR32: T[];
  rightR16: T[];
  rightQF: T[];
  rightSF: T;
  final: T;
  thirdPlace: T | null;
} {
  const byNumber = new Map<number, T>();
  for (const m of knockoutMatches) {
    byNumber.set(m.matchNumber, m);
  }

  const r32 = knockoutMatches.filter((m) => m.stage === "ROUND_OF_32").sort((a, b) => a.matchNumber - b.matchNumber);
  const r16 = knockoutMatches.filter((m) => m.stage === "ROUND_OF_16").sort((a, b) => a.matchNumber - b.matchNumber);
  const qf = knockoutMatches.filter((m) => m.stage === "QUARTER_FINAL").sort((a, b) => a.matchNumber - b.matchNumber);
  const sf = knockoutMatches.filter((m) => m.stage === "SEMI_FINAL").sort((a, b) => a.matchNumber - b.matchNumber);
  const finalMatch = knockoutMatches.find((m) => m.stage === "FINAL")!;
  const thirdPlace = knockoutMatches.find((m) => m.stage === "THIRD_PLACE") ?? null;

  const leftSFMatch = sf[0];
  const rightSFMatch = sf[1];

  const leftSFHomeNum = parseMatchNumber(leftSFMatch.placeholderHome);
  const leftSFAwayNum = parseMatchNumber(leftSFMatch.placeholderAway);
  const leftQFMatches = qf.filter(
    (m) => m.matchNumber === leftSFHomeNum || m.matchNumber === leftSFAwayNum
  );

  const rightSFHomeNum = parseMatchNumber(rightSFMatch.placeholderHome);
  const rightSFAwayNum = parseMatchNumber(rightSFMatch.placeholderAway);
  const rightQFMatches = qf.filter(
    (m) => m.matchNumber === rightSFHomeNum || m.matchNumber === rightSFAwayNum
  );

  const leftQFNums = new Set(leftQFMatches.map((m) => m.matchNumber));
  const leftR16Nums = new Set<number>();
  for (const qfMatch of leftQFMatches) {
    const h = parseMatchNumber(qfMatch.placeholderHome);
    const a = parseMatchNumber(qfMatch.placeholderAway);
    if (h) leftR16Nums.add(h);
    if (a) leftR16Nums.add(a);
  }
  const leftR16Matches = r16.filter((m) => leftR16Nums.has(m.matchNumber));

  const leftR32Nums = new Set<number>();
  for (const r16Match of leftR16Matches) {
    const h = parseMatchNumber(r16Match.placeholderHome);
    const a = parseMatchNumber(r16Match.placeholderAway);
    if (h) leftR32Nums.add(h);
    if (a) leftR32Nums.add(a);
  }
  const leftR32Matches = r32.filter((m) => leftR32Nums.has(m.matchNumber));

  const rightR16Nums = new Set<number>();
  for (const qfMatch of rightQFMatches) {
    const h = parseMatchNumber(qfMatch.placeholderHome);
    const a = parseMatchNumber(qfMatch.placeholderAway);
    if (h) rightR16Nums.add(h);
    if (a) rightR16Nums.add(a);
  }
  const rightR16Matches = r16.filter((m) => rightR16Nums.has(m.matchNumber));

  const rightR32Nums = new Set<number>();
  for (const r16Match of rightR16Matches) {
    const h = parseMatchNumber(r16Match.placeholderHome);
    const a = parseMatchNumber(r16Match.placeholderAway);
    if (h) rightR32Nums.add(h);
    if (a) rightR32Nums.add(a);
  }
  const rightR32Matches = r32.filter((m) => rightR32Nums.has(m.matchNumber));

  return {
    leftR32: leftR32Matches,
    leftR16: leftR16Matches,
    leftQF: leftQFMatches,
    leftSF: leftSFMatch,
    rightR32: rightR32Matches,
    rightR16: rightR16Matches,
    rightQF: rightQFMatches,
    rightSF: rightSFMatch,
    final: finalMatch,
    thirdPlace,
  };
}

export function getMatchPairs<T extends BracketMatch>(
  roundMatches: T[],
  nextRoundMatches: T[]
): [T, T][] {
  const pairs: [T, T][] = [];
  for (const nextMatch of nextRoundMatches) {
    const homeNum = parseMatchNumber(nextMatch.placeholderHome);
    const awayNum = parseMatchNumber(nextMatch.placeholderAway);
    const homeMatch = roundMatches.find((m) => m.matchNumber === homeNum);
    const awayMatch = roundMatches.find((m) => m.matchNumber === awayNum);
    if (homeMatch && awayMatch) {
      pairs.push([homeMatch, awayMatch]);
    }
  }
  return pairs;
}

function orderMatchesByBracketPath<T extends BracketMatch>(
  matches: T[],
  nextRoundMatches: T[]
): T[] {
  if (nextRoundMatches.length === 0) return matches;
  const ordered: T[] = [];
  const used = new Set<number>();
  for (const next of nextRoundMatches) {
    const homeNum = parseMatchNumber(next.placeholderHome);
    const awayNum = parseMatchNumber(next.placeholderAway);
    const homeMatch = matches.find((m) => m.matchNumber === homeNum);
    const awayMatch = matches.find((m) => m.matchNumber === awayNum);
    if (homeMatch && !used.has(homeMatch.matchNumber)) {
      ordered.push(homeMatch);
      used.add(homeMatch.matchNumber);
    }
    if (awayMatch && !used.has(awayMatch.matchNumber)) {
      ordered.push(awayMatch);
      used.add(awayMatch.matchNumber);
    }
  }
  for (const m of matches) {
    if (!used.has(m.matchNumber)) ordered.push(m);
  }
  return ordered;
}

export function buildLinearBracketData<T extends BracketMatch>(
  knockoutMatches: T[]
): LinearBracketData<T> {
  const r32 = knockoutMatches
    .filter((m) => m.stage === "ROUND_OF_32")
    .sort((a, b) => a.matchNumber - b.matchNumber);
  const r16 = knockoutMatches
    .filter((m) => m.stage === "ROUND_OF_16")
    .sort((a, b) => a.matchNumber - b.matchNumber);
  const qf = knockoutMatches
    .filter((m) => m.stage === "QUARTER_FINAL")
    .sort((a, b) => a.matchNumber - b.matchNumber);
  const sf = knockoutMatches
    .filter((m) => m.stage === "SEMI_FINAL")
    .sort((a, b) => a.matchNumber - b.matchNumber);
  const finalMatch = knockoutMatches.find((m) => m.stage === "FINAL");
  const thirdPlace = knockoutMatches.find((m) => m.stage === "THIRD_PLACE") ?? null;

  const finalArr = finalMatch ? [finalMatch] : [];

  const orderedR32 = orderMatchesByBracketPath(r32, r16);
  const orderedR16 = orderMatchesByBracketPath(r16, qf);
  const orderedQF = orderMatchesByBracketPath(qf, sf);
  const orderedSF = orderMatchesByBracketPath(sf, finalArr);

  const rounds: LinearBracketRound<T>[] = [];

  if (orderedR32.length > 0) {
    rounds.push({ stage: "ROUND_OF_32", label: "ROUND_OF_32", matches: orderedR32 });
  }
  if (orderedR16.length > 0) {
    rounds.push({ stage: "ROUND_OF_16", label: "ROUND_OF_16", matches: orderedR16 });
  }
  if (orderedQF.length > 0) {
    rounds.push({ stage: "QUARTER_FINAL", label: "QUARTER_FINAL", matches: orderedQF });
  }
  if (orderedSF.length > 0) {
    rounds.push({ stage: "SEMI_FINAL", label: "SEMI_FINAL", matches: orderedSF });
  }
  if (finalMatch) {
    rounds.push({ stage: "FINAL", label: "FINAL", matches: [finalMatch] });
  }

  return { rounds, thirdPlace };
}
