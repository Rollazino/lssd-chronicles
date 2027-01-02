export type CommandOfficer = {
  name: string;
  title: string;
  experience: string;
  image: string;
  description: string;
  achievements: string[];
  status: "alive" | "dead";
  endOfWatch?: {
    memorialQuote: string;
  };
};

export type CommandContent = {
  commandStaff: CommandOfficer[];
  supervisorStaff: CommandOfficer[];
};

export type EndOfWatchOfficer = {
  name: string;
  title: string;
  experience: string;
  image: string;
  description: string;
  achievements: string[];
  status: "dead";
  dateOfDeath: string;
  memorialQuote: string;
};

export type EndOfWatchContent = {
  officers: EndOfWatchOfficer[];
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isStringArray = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === "string");

const isCommandOfficer = (value: unknown): value is CommandOfficer =>
  isRecord(value)
  && typeof value.name === "string"
  && value.name.trim().length > 0
  && typeof value.title === "string"
  && value.title.trim().length > 0
  && typeof value.experience === "string"
  && typeof value.image === "string"
  && value.image.trim().length > 0
  && typeof value.description === "string"
  && isStringArray(value.achievements)
  && (value.status === "alive" || value.status === "dead")
  && (
    value.endOfWatch === undefined
    || (
      value.status === "dead"
      &&
      isRecord(value.endOfWatch)
      && typeof value.endOfWatch.memorialQuote === "string"
    )
  );

const isEndOfWatchOfficer = (value: unknown): value is EndOfWatchOfficer =>
  isRecord(value)
  && typeof value.name === "string"
  && value.name.trim().length > 0
  && typeof value.title === "string"
  && value.title.trim().length > 0
  && typeof value.experience === "string"
  && typeof value.image === "string"
  && value.image.trim().length > 0
  && typeof value.description === "string"
  && isStringArray(value.achievements)
  && value.status === "dead"
  && typeof value.dateOfDeath === "string"
  && /^\d{4}-\d{2}-\d{2}$/.test(value.dateOfDeath)
  && !Number.isNaN(Date.parse(`${value.dateOfDeath}T00:00:00`))
  && typeof value.memorialQuote === "string";

export const isCommandContent = (value: unknown): value is CommandContent =>
  isRecord(value)
  && Array.isArray(value.commandStaff)
  && value.commandStaff.length > 0
  && value.commandStaff.every(isCommandOfficer)
  && Array.isArray(value.supervisorStaff)
  && value.supervisorStaff.length > 0
  && value.supervisorStaff.every(isCommandOfficer);

export const isEndOfWatchContent = (value: unknown): value is EndOfWatchContent =>
  isRecord(value)
  && Array.isArray(value.officers)
  && value.officers.length > 0
  && value.officers.every(isEndOfWatchOfficer);
