import React from "react";
import { Box, FormControlLabel, Grid, Switch, Tooltip, Typography } from "@mui/material";
import { CheckRounded as CheckIcon } from "@mui/icons-material";
import { DateTimePicker } from "@mui/x-date-pickers/DateTimePicker";
import { DatePicker } from "@mui/x-date-pickers/DatePicker";
import { LocalizationProvider } from "@mui/x-date-pickers/LocalizationProvider";
import { AdapterDateFns } from "@mui/x-date-pickers/AdapterDateFns";
import { endOfDay, format, startOfDay } from "date-fns";

import TextField from "../../components/TextField";
import Select from "../../components/Select";

export const EVENT_TYPES = ["Meeting", "Appointment", "Deadline", "Task", "Reminder", "Other"];

const TYPE_COLORS = {
  Meeting: "#1976d2",
  Appointment: "#2e7d32",
  Deadline: "#d32f2f",
  Task: "#ed6c02",
  Reminder: "#9c27b0",
  Other: "#616161",
};

export const COLORS = [
  { name: "Blue", value: "#1976d2" },
  { name: "Green", value: "#2e7d32" },
  { name: "Red", value: "#d32f2f" },
  { name: "Orange", value: "#ed6c02" },
  { name: "Purple", value: "#9c27b0" },
  { name: "Pink", value: "#c2185b" },
  { name: "Teal", value: "#00796b" },
  { name: "Gray", value: "#616161" },
  { name: "Indigo", value: "#303f9f" },
  { name: "Brown", value: "#5d4037" },
  { name: "Cyan", value: "#0097a7" },
  { name: "Amber", value: "#ff6f00" },
];

const REMINDERS = [
  { label: "No reminder", value: "None" },
  { label: "15 minutes before", value: "15_minutes" },
  { label: "30 minutes before", value: "30_minutes" },
  { label: "1 hour before", value: "1_hour" },
  { label: "2 hours before", value: "2_hours" },
  { label: "1 day before", value: "1_day" },
  { label: "2 days before", value: "2_days" },
  { label: "1 week before", value: "1_week" },
];

const REPEATS = [
  { label: "Does not repeat", value: "none" },
  { label: "Every day", value: "daily" },
  { label: "Every week", value: "weekly" },
  { label: "Every month", value: "monthly" },
  { label: "Every year", value: "yearly" },
];

const toDateTime = (value) => format(new Date(value), "yyyy-MM-dd HH:mm:ss");

/** What the API expects from the form: full date and time, whole days for all-day events. */
export const eventPayload = (form) => {
  const start = form.is_all_day ? startOfDay(form.start_date) : form.start_date;
  const end = form.end_date
    ? form.is_all_day
      ? endOfDay(form.end_date)
      : form.end_date
    : form.is_all_day
    ? endOfDay(form.start_date)
    : null;
  return {
    title: form.title,
    description: form.description,
    location: form.location,
    color: form.color,
    event_type: form.event_type,
    reminder_type: form.reminder_type || "None",
    is_all_day: !!form.is_all_day,
    is_recurring: !!form.is_recurring,
    recurring_pattern: form.is_recurring ? form.recurring_pattern : null,
    recurring_end_date:
      form.is_recurring && form.recurring_end_date ? format(form.recurring_end_date, "yyyy-MM-dd") : null,
    start_date: toDateTime(start),
    end_date: end ? toDateTime(end) : null,
    ...(form.status ? { status: form.status } : {}),
  };
};

const Label = ({ children, required }) => (
  <Typography fontWeight={500} sx={{ mx: 0.5, mb: 0.5 }}>
    {children}
    {required ? (
      <Typography component="span" color="error.main" fontWeight="bold" ml={0.25}>
        *
      </Typography>
    ) : null}
  </Typography>
);

const pickerProps = { textField: { fullWidth: true, size: "small" } };

const EventFields = ({ form, setForm, titleRef }) => {
  const set = (changes) => setForm({ ...form, ...changes });
  const Picker = form.is_all_day ? DatePicker : DateTimePicker;

  return (
    <LocalizationProvider dateAdapter={AdapterDateFns}>
      <Grid container spacing={2}>
        <Grid size={12}>
          <TextField
            ref={titleRef}
            label="Title"
            placeholder="Add title"
            fullWidth
            required
            value={form.title}
            onChange={(value) => set({ title: value })}
          />
        </Grid>

        <Grid size={{ xs: 12, sm: 6 }}>
          <Label required>{form.is_all_day ? "Start date" : "Starts"}</Label>
          <Picker
            value={form.start_date}
            onChange={(value) => value && !isNaN(value) && set({ start_date: value })}
            slotProps={pickerProps}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6 }}>
          <Label>{form.is_all_day ? "End date" : "Ends"}</Label>
          <Picker
            value={form.end_date}
            minDateTime={form.is_all_day ? undefined : form.start_date}
            minDate={form.start_date}
            onChange={(value) => set({ end_date: value && !isNaN(value) ? value : null })}
            slotProps={{
              ...pickerProps,
              textField: {
                ...pickerProps.textField,
                placeholder: form.is_all_day ? "Same day" : "One hour later",
              },
            }}
          />
        </Grid>

        <Grid size={{ xs: 12, sm: 6 }}>
          <FormControlLabel
            control={<Switch checked={!!form.is_all_day} onChange={(e) => set({ is_all_day: e.target.checked })} />}
            label="All day"
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6 }}>
          <Select
            label="Repeat"
            fullWidth
            options={REPEATS}
            optionsLabel="label"
            optionsValue="value"
            value={form.is_recurring ? form.recurring_pattern || "weekly" : "none"}
            onChange={(value) =>
              set(
                value && value !== "none"
                  ? { is_recurring: true, recurring_pattern: value }
                  : { is_recurring: false, recurring_pattern: null, recurring_end_date: null }
              )
            }
          />
        </Grid>
        {form.is_recurring ? (
          <Grid size={{ xs: 12, sm: 6 }} sx={{ ml: { sm: "auto" } }}>
            <Label>Repeat until</Label>
            <DatePicker
              value={form.recurring_end_date}
              minDate={form.start_date}
              onChange={(value) => set({ recurring_end_date: value && !isNaN(value) ? value : null })}
              slotProps={{ textField: { fullWidth: true, size: "small", placeholder: "No end" } }}
            />
          </Grid>
        ) : null}

        <Grid size={{ xs: 12, sm: 6 }}>
          <Select
            label="Event Type"
            fullWidth
            required
            options={EVENT_TYPES.map((type) => ({ label: type, value: type }))}
            optionsLabel="label"
            optionsValue="value"
            value={form.event_type}
            onChange={(value) => set({ event_type: value, color: TYPE_COLORS[value] || form.color })}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6 }}>
          <Select
            label="Reminder"
            fullWidth
            options={REMINDERS}
            optionsLabel="label"
            optionsValue="value"
            value={form.reminder_type || "None"}
            onChange={(value) => set({ reminder_type: value || "None" })}
          />
        </Grid>

        <Grid size={12}>
          <TextField
            label="Location"
            placeholder="Add location"
            fullWidth
            value={form.location}
            onChange={(value) => set({ location: value })}
          />
        </Grid>
        <Grid size={12}>
          <TextField
            label="Description"
            placeholder="Add description"
            fullWidth
            multiline
            rows={3}
            value={form.description}
            onChange={(value) => set({ description: value })}
          />
        </Grid>

        <Grid size={12}>
          <Label>Colour</Label>
          <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1, px: 0.5 }}>
            {COLORS.map((color) => (
              <Tooltip key={color.value} title={color.name}>
                <Box
                  component="button"
                  type="button"
                  aria-label={color.name}
                  onClick={() => set({ color: color.value })}
                  sx={{
                    width: 28,
                    height: 28,
                    p: 0,
                    border: 0,
                    borderRadius: "50%",
                    bgcolor: color.value,
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    color: "#fff",
                    outline: form.color === color.value ? `2px solid ${color.value}` : "none",
                    outlineOffset: 2,
                    "&:hover": { transform: "scale(1.1)" },
                  }}
                >
                  {form.color === color.value ? <CheckIcon sx={{ fontSize: 18 }} /> : null}
                </Box>
              </Tooltip>
            ))}
          </Box>
        </Grid>
      </Grid>
    </LocalizationProvider>
  );
};

export default EventFields;
