export const MEDIA_RANKS: readonly string[] = [
  "Deputy I",
  "Deputy II",
  "Deputy III",
  "Deputy III+I",
  "Sergeant",
  "Sergeant II",
  "Lieutenant",
  "Captain",
  "Area Commander",
  "Assistant Sheriff",
  "Undersheriff",
  "Sheriff",
];

export const COMMAND_STAFF_RANKS: readonly string[] = [
  "Lieutenant",
  "Captain",
  "Area Commander",
  "Assistant Sheriff",
  "Undersheriff",
  "Sheriff",
];

export const SUPERVISOR_STAFF_RANKS: readonly string[] = [
  "Sergeant",
  "Sergeant II",
];

export const END_OF_WATCH_RANKS = MEDIA_RANKS;

export const getRankOptions = (ranks: readonly string[], currentRank: string): string[] =>
  currentRank && !ranks.includes(currentRank) ? [currentRank, ...ranks] : [...ranks];
