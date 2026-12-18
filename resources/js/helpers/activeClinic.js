/**
 * The clinic a Director or Admin has open. The server ignores it for everyone else.
 *
 * Each browser tab keeps its own choice (sessionStorage), so switching clinic in one tab can
 * never make another tab save into the wrong clinic. localStorage only remembers the last
 * choice for tabs opened later.
 */
const KEY = "active_clinic_id";

export const ACTIVE_CLINIC_HEADER = "X-Clinic-Id";

export const getActiveClinicId = () => {
  const current = window.sessionStorage.getItem(KEY);
  if (current) {
    return current;
  }

  const last = window.localStorage.getItem(KEY);
  if (last) {
    window.sessionStorage.setItem(KEY, last);
  }
  return last;
};

export const clearActiveClinic = () => {
  window.sessionStorage.removeItem(KEY);
  window.localStorage.removeItem(KEY);
};

/** Opens a clinic. The page is reloaded so nothing from the previous clinic stays on it. */
export const openClinic = (id, path = "/dashboard") => {
  window.sessionStorage.setItem(KEY, String(id));
  window.localStorage.setItem(KEY, String(id));
  window.location.assign(path);
};

export const canManageClinics = (user) =>
  user?.role === "Admin" || user?.role === "Director";
