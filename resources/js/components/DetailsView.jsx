import React from "react";
import { Avatar, Box, Chip, Divider, Grid, Stack, Typography } from "@mui/material";

/** First letter of the name, e.g. "Abdulswamad Mohammed" -> "A". */
const initials = (text = "") => {
  const name = String(text).replace(/\([^)]*\)/g, " ").trim();
  return name ? name[0].toUpperCase() : "";
};

const isEmpty = (value) => value === null || value === undefined || value === "" || value === "N/A";

/** One field: a small grey icon, the label, and the value under it. */
// inverse: white text for a dark background (e.g. the navy patient banner).
export const DetailItem = ({ label, value, icon, inverse = false }) => (
  <Stack direction="row" spacing={1.5} alignItems="flex-start">
    {icon ? (
      <Box
        sx={{
          color: inverse ? "rgba(255,255,255,0.75)" : "text.secondary",
          display: "flex",
          pt: 0.25,
          "& svg": { fontSize: 18 },
        }}
      >
        {icon}
      </Box>
    ) : null}
    <Box minWidth={0}>
      <Typography
        variant="caption"
        display="block"
        sx={{ color: inverse ? "rgba(255,255,255,0.72)" : "text.secondary" }}
      >
        {label}
      </Typography>
      <Typography
        variant="body2"
        fontWeight={500}
        component="div"
        sx={{
          whiteSpace: "pre-wrap",
          wordBreak: "break-word",
          color: inverse
            ? isEmpty(value) ? "rgba(255,255,255,0.5)" : "#fff"
            : isEmpty(value) ? "text.disabled" : "text.primary",
        }}
      >
        {isEmpty(value) ? "-" : value}
      </Typography>
    </Box>
  </Stack>
);

/**
 * The body of a "details" modal, kept plain: who it is about, then the fields in two columns.
 *
 * header:   { title, subtitle, icon?, chips?: [{ label, color?, icon? }] }
 * sections: [{ items: [{ label, value, icon, wide?, hidden? }] }]  groups are separated by a thin line
 */
const DetailsView = ({ header, sections = [], footer }) => (
  // Lines up with the modal's title.
  <Box sx={{ px: { xs: 2, sm: 4 }, pb: 2 }}>
    {header ? (
      <>
        <Stack direction="row" spacing={2} alignItems="center">
          <Avatar sx={{ bgcolor: "primary.main", width: 48, height: 48, fontWeight: 600 }}>
            {header.icon || initials(header.title)}
          </Avatar>
          <Box flexGrow={1} minWidth={0}>
            <Typography variant="subtitle1" fontWeight={700} noWrap>
              {header.title || "-"}
            </Typography>
            {header.subtitle ? (
              <Typography variant="body2" color="text.secondary">
                {header.subtitle}
              </Typography>
            ) : null}
          </Box>
          {header.chips?.length ? (
            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap justifyContent="flex-end">
              {header.chips.map((chip) => (
                <Chip key={chip.label} label={chip.label} color={chip.color || "default"} size="small" variant="outlined" />
              ))}
            </Stack>
          ) : null}
        </Stack>
        <Divider sx={{ my: 2.5 }} />
      </>
    ) : null}

    {sections.map((section, index) => (
      <React.Fragment key={index}>
        {index > 0 ? <Divider sx={{ my: 2.5 }} /> : null}
        <Grid container rowSpacing={2.5} columnSpacing={3}>
          {section.items
            .filter((item) => !item.hidden)
            .map((item) => (
              <Grid size={{ xs: 12, sm: item.wide ? 12 : 6 }} key={item.label}>
                <DetailItem {...item} />
              </Grid>
            ))}
        </Grid>
      </React.Fragment>
    ))}

    {footer ? (
      <>
        <Divider sx={{ my: 2.5 }} />
        {footer}
      </>
    ) : null}
  </Box>
);

export default DetailsView;
