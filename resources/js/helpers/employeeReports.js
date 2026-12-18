import { formatDateForDb } from "../helpers";

/**
 * Save one of the monthly report forms on the server and return its id.
 * The whole form is kept as JSON in `activities_completed`; `type` tells the forms apart.
 */
export const saveMonthlyReport = async ({ id, type, form, startDate, endDate, ...fields }) => {
  const payload = {
    report_type: "Monthly",
    report_date: formatDateForDb(startDate || new Date()),
    end_date: formatDateForDb(endDate || new Date()),
    activities_completed: JSON.stringify({ ...form, _report_type: type }),
    ...fields,
  };

  const response = id
    ? await window.axios.put(`api/employee-reports/${id}`, payload)
    : await window.axios.post("api/employee-reports", payload);

  return response.data.data.id;
};
