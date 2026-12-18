import React from "react";
import { Box, Card, CardContent, Stack, Typography } from "@mui/material";
import { useTheme } from "@mui/material/styles";
import ArrowUpIcon from "@mui/icons-material/ArrowUpwardRounded";
import ArrowDownIcon from "@mui/icons-material/ArrowDownwardRounded";

import { numberFormat } from "../../../helpers";

// Validated categorical palette (fixed order). A branch keeps its colour on every chart:
// colour follows the branch's position in the clinic list (by id), never its rank.
export const BRANCH_COLORS = {
  light: [
    "#257de0",
    "#f47230",
    "#00b894",
    "#f2a600",
    "#ee7fac",
    "#008a17",
    "#6a4ce2",
    "#ec4647",
  ],
  dark: [
    "#338ced",
    "#e76624",
    "#00a888",
    "#d28e05",
    "#e24d8b",
    "#0aac23",
    "#9887ef",
    "#eb6263",
  ],
};
export const OTHER_COLOR = { light: "#8c8c8c", dark: "#7a7a7a" };

// numberFormat shows negative numbers as zero, which would hide a loss.
export const money = (value) =>
  value === null || value === undefined
    ? "-"
    : value < 0
      ? `-${numberFormat(Math.abs(Math.round(value)))}`
      : numberFormat(Math.round(value));
export const percent = (value) =>
  value === null || value === undefined ? "-" : `${value}%`;

export const startOfMonth = () =>
  new Date(new Date().getFullYear(), new Date().getMonth(), 1);
const startOfWeek = () => {
  const now = new Date();
  const monday = (now.getDay() + 6) % 7; // weeks start on Monday
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() - monday);
};

const ymd = (d) => {
  const date = d ? new Date(d) : null;
  return date && !isNaN(date)
    ? `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`
    : "";
};

/** The label of the quick range matching the chosen dates, if any. */
export const activeRange = (start, end) =>
  (RANGES.find(([, range]) => {
    const [s, e] = range();
    return ymd(s) === ymd(start) && ymd(e) === ymd(end);
  }) || [null])[0];

export const RANGES = [
  ["This week", () => [startOfWeek(), new Date()]],
  ["This month", () => [startOfMonth(), new Date()]],
  [
    "Last month",
    () => {
      const now = new Date();
      return [
        new Date(now.getFullYear(), now.getMonth() - 1, 1),
        new Date(now.getFullYear(), now.getMonth(), 0),
      ];
    },
  ],
  ["Last 30 days", () => [new Date(Date.now() - 29 * 864e5), new Date()]],
  ["This year", () => [new Date(new Date().getFullYear(), 0, 1), new Date()]],
];

/** Change against the previous period, with an arrow and words so it never relies on colour. */
export const Change = ({ value, inverse = false, points = false }) => {
  if (value === null || value === undefined) {
    return (
      <Typography
        variant="caption"
        color="text.secondary"
      >
        no earlier data
      </Typography>
    );
  }
  const good = inverse ? value < 0 : value > 0;
  const Icon = value >= 0 ? ArrowUpIcon : ArrowDownIcon;
  return (
    <Stack
      direction="row"
      spacing={0.25}
      alignItems="center"
      component="span"
    >
      <Icon
        sx={{
          fontSize: 14,
          color:
            value === 0
              ? "text.secondary"
              : good
                ? "success.main"
                : "error.main",
        }}
      />
      <Typography
        variant="caption"
        color="text.secondary"
        component="span"
      >
        {Math.abs(value)}
        {points ? " pts" : "%"} vs previous
      </Typography>
    </Stack>
  );
};

/** A dashboard section, styled like the sections of the main Dashboard. */
export const Section = ({ icon, title, subtitle, children }) => {
  const theme = useTheme();
  return (
    <Card
      sx={{ mb: 4, boxShadow: "0 2px 12px rgba(0,0,0,0.08)", borderRadius: 2 }}
    >
      <CardContent>
        <Typography
          variant="h5"
          sx={{
            fontWeight: 700,
            mb: subtitle ? 0.5 : 3,
            color: theme.palette.primary.main,
            display: "flex",
            alignItems: "center",
            gap: 1,
          }}
        >
          {icon} {title}
        </Typography>
        {subtitle ? (
          <Typography
            variant="body2"
            color="text.secondary"
            mb={3}
          >
            {subtitle}
          </Typography>
        ) : null}
        {children}
      </CardContent>
    </Card>
  );
};

/** InfoCard value on one line and the branch on the next, so long names do not push the icon down. */
export const TwoLines = ({ value, branch }) => (
  <>
    <Box component="span" display="block" sx={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
      {value}
    </Box>
    <Box component="span" display="block" sx={{ fontSize: "0.8rem", fontWeight: 500, opacity: 0.85, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
      {branch}
    </Box>
  </>
);

export const BranchDot = ({ color }) => (
  <Box
    component="span"
    sx={{
      width: 10,
      height: 10,
      borderRadius: "50%",
      bgcolor: color,
      flexShrink: 0,
      display: "inline-block",
    }}
  />
);

/** Change against the previous period, short enough for a dashboard card. Rates change in points. */
export const changeText = (value, points = false) =>
  value === null || value === undefined
    ? "no prev data"
    : value === 0
      ? "same as prev"
      : `${value > 0 ? "+" : "\u2212"}${Math.abs(value)}${points ? " pts" : "%"} vs prev`;
