import React, { useEffect, useState } from "react";
import { Box, Stack } from "@mui/material";
import CalendarIcon from "@mui/icons-material/CalendarTodayRounded";
import ClockIcon from "@mui/icons-material/AccessTimeRounded";

const metaSx = {
  display: "inline-flex",
  alignItems: "center",
  gap: 1,
  color: "rgba(255, 255, 255, 0.7)",
  fontSize: 13,
  whiteSpace: "nowrap",
  "& strong": { color: "#fff", fontWeight: 500 },
  "& svg": { fontSize: 16 },
};

/** Today's date and the time for the top bar. Kept apart so only it re-renders each tick. */
const HeaderClock = ({ sx }) => {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 15000);
    return () => clearInterval(timer);
  }, []);

  return (
    <Stack direction="row" alignItems="center" spacing={1.5} sx={sx}>
      <Box sx={{ width: "1px", height: 20, bgcolor: "rgba(255, 255, 255, 0.14)" }} />
      <Box component="span" sx={metaSx}>
        <CalendarIcon />
        <strong>
          {now.toLocaleDateString("en-US", {
            weekday: "long",
            year: "numeric",
            month: "long",
            day: "numeric",
          })}
        </strong>
      </Box>
      <Box component="span" sx={metaSx}>
        <ClockIcon />
        <strong>{now.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" })}</strong>
      </Box>
    </Stack>
  );
};

export default HeaderClock;
