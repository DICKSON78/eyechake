import React from "react";
import { Box, Grid } from "@mui/material";
import { DetailItem } from "./DetailsView";
import {
  AttachMoneyRounded,
  BadgeRounded,
  CalendarTodayRounded,
  CategoryRounded,
  EmailRounded,
  FlagRounded,
  GroupsRounded,
  InfoOutlined,
  LocalHospitalRounded,
  NotesRounded,
  PersonRounded,
  PhoneRounded,
  PlaceRounded,
  ScheduleRounded,
  TitleRounded,
  TrackChangesRounded,
} from "@mui/icons-material";

// An icon that fits the field, picked from its label; an item may also pass its own icon.
const ICONS = [
  [/phone|mobile|contact/i, PhoneRounded],
  [/e-?mail/i, EmailRounded],
  [/date|day|timeline|period|deadline/i, CalendarTodayRounded],
  [/time|duration/i, ScheduleRounded],
  [/amount|price|cost|budget|total|paid|balance|bill|fee/i, AttachMoneyRounded],
  [/status|priority|stage/i, FlagRounded],
  [/doctor|surgeon|procedure|diagnos|eye|clinic/i, LocalHospitalRounded],
  [/patient|name|by$|client|customer|person/i, PersonRounded],
  [/number|no\.|#|id$|code/i, BadgeRounded],
  [/audience|team|members|participants/i, GroupsRounded],
  [/goal|target|objective/i, TrackChangesRounded],
  [/type|category|method|mode|channel/i, CategoryRounded],
  [/address|location|region|district|place/i, PlaceRounded],
  [/title|subject/i, TitleRounded],
  [/note|remark|description|overview|message|comment|plan|deliverable/i, NotesRounded],
];

const iconFor = (label) => {
  const match = ICONS.find(([pattern]) => pattern.test(String(label || "")));
  const Icon = match ? match[1] : InfoOutlined;
  return <Icon />;
};

const Descriptions = ({ columns, items, containerProps, itemSpacing, itemProps }) => {
  items = (items || []).filter((e) => !!e.value);
  columns = columns || 3;

  // Pages that show it above their content ask for an outlined box; keep that as a thin border.
  const { variant, sx, ...boxProps } = containerProps || {};
  const outlined = variant === "outlined" ? { border: 1, borderColor: "divider", borderRadius: 2 } : {};

  return (
    <Box {...boxProps} sx={{ width: "100%", ...outlined, ...sx }}>
      <Grid container rowSpacing={itemSpacing || 2.5} columnSpacing={3} sx={{ width: "100%" }}>
        {items.map((e, i) => {
          const long = typeof e.value === "string" && e.value.length > 60;
          return (
            <Grid
              key={i}
              size={{ md: long ? 12 : Math.ceil(12 / columns), sm: long ? 12 : 6, xs: 12 }}
              {...itemProps}
            >
              <DetailItem label={e.label} value={e.value} icon={e.icon || iconFor(e.label)} />
            </Grid>
          );
        })}
      </Grid>
    </Box>
  );
};

export default Descriptions;
