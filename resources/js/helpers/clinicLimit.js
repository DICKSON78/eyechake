/**
 * How many clinics (branches) the system may hold, from the server
 * (config app.max_clinics). 0 means no limit.
 */
export const maxClinics = () => Number(window.user?.max_clinics) || 0;

/** True when no more clinics may be created. `count` is the number already there. */
export const clinicLimitReached = (count) => {
  const max = maxClinics();
  const known = Math.max(Number(count) || 0, (window.user?.clinics || []).length);
  return max > 0 && known >= max;
};

export const clinicLimitMessage = () =>
  `You have reached the limit of ${maxClinics()} branches. To add another branch, contact your system provider.`;
