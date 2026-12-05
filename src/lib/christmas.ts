export const isChristmasPeriod = (today = new Date()) => {
  const month = today.getMonth();
  const day = today.getDate();

  return (month === 11 && day >= 1) || (month === 0 && day <= 10);
};
