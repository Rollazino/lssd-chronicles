export const MEDIA_RANKS: readonly string[] = [
  "Deputy I",
  "Deputy II",
  "Deputy III",
  "Deputy III+I",
  "Sergeant",
  "Sergeant II",
  "Lieutenant",
  "Captain",
  "Commander",
  "Assistant Sheriff",
  "Undersheriff",
  "Sheriff",
];

export const COMMAND_STAFF_RANKS: readonly string[] = [
  "Lieutenant",
  "Captain",
  "Commander",
  "Assistant Sheriff",
  "Undersheriff",
  "Sheriff",
];

export const SUPERVISOR_STAFF_RANKS: readonly string[] = [
  "Sergeant",
  "Sergeant II",
];

export const END_OF_WATCH_RANKS = MEDIA_RANKS;

export const normalizeRankName = (rank: string): string =>
  rank === "Area Commander" ? "Commander" : rank;

export const getRankOrder = (rank: string): number =>
  MEDIA_RANKS.indexOf(normalizeRankName(rank));

export const sortByRankDescending = <T extends { title: string }>(officers: readonly T[]): T[] =>
  officers
    .map((officer, index) => ({
      officer: { ...officer, title: normalizeRankName(officer.title) },
      index,
    }))
    .sort((a, b) => getRankOrder(b.officer.title) - getRankOrder(a.officer.title) || a.index - b.index)
    .map(({ officer }) => officer);

export const getRankOptions = (ranks: readonly string[], currentRank: string): string[] =>
  currentRank && !ranks.includes(normalizeRankName(currentRank))
    ? [normalizeRankName(currentRank), ...ranks]
    : [...ranks];
