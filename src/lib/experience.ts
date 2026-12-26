const getYearUnit = (value: number) => {
  const lastTwoDigits = value % 100;
  const lastDigit = value % 10;

  if (value === 1) return "rok";
  if (lastTwoDigits < 12 || lastTwoDigits > 14) {
    if (lastDigit >= 2 && lastDigit <= 4) return "roky";
  }
  return "let";
};

export const formatExperience = (experience: string) => {
  const trimmedExperience = experience.trim();
  if (!trimmedExperience) return experience;

  if (/^\d+$/.test(trimmedExperience)) {
    const years = Number(trimmedExperience);
    return `${trimmedExperience} ${getYearUnit(years)}`;
  }

  return experience.replace(/(\d+)\s*(?:rok(?:y|ů)?|let)\b/gi, (match, count: string) => {
    const years = Number(count);
    return `${count} ${getYearUnit(years)}`;
  });
};
