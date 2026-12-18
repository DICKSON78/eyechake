import React, { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Box,
  Button,
  Card,
  Checkbox,
  Chip,
  Divider,
  Grid,
  IconButton,
  Popover,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography,
  useMediaQuery,
} from "@mui/material";
import { alpha, useTheme } from "@mui/material/styles";
import {
  AddRounded as AddIcon,
  ChevronLeftRounded as PrevIcon,
  ChevronRightRounded as NextIcon,
  CloseRounded as CloseIcon,
  EditRounded as EditIcon,
  PlaceRounded as PlaceIcon,
  PhoneRounded as PhoneIcon,
  NotesRounded as NotesIcon,
  PersonRounded as PersonIcon,
  RepeatRounded as RepeatIcon,
  OpenInNewRounded as OpenIcon,
  RefreshRounded as RefreshIcon,
} from "@mui/icons-material";
import {
  addDays,
  addMonths,
  addWeeks,
  differenceInCalendarDays,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  isToday,
  startOfDay,
  startOfMonth,
  startOfWeek,
} from "date-fns";

import Page from "../../components/Page";
import Modal from "../../components/Modal";
import { useFetch, useToast } from "../../hooks";
import { formatError } from "../../helpers";
import CreateEvent from "./CreateEvent";
import EditEvent from "./EditEvent";
import { canManageClinics } from "../../helpers/activeClinic";

const WEEK = { weekStartsOn: 1 };
const HOUR_HEIGHT = 48;
const HOURS = Array.from({ length: 24 }, (_, i) => i);

const SOURCES = [
  { key: "event", label: "Office events", color: "#1976d2" },
  { key: "appointment", label: "Website appointments", color: "#7b1fa2" },
  { key: "return", label: "Patients to return", color: "#ef6c00" },
];

// Patients due back: few, some, or many on one day, so busy days stand out.
const RETURN_LEVELS = [
  { max: 2, color: "#2e7d32", label: "1-2 patients" },
  { max: 5, color: "#ef6c00", label: "3-5 patients" },
  { max: Infinity, color: "#c62828", label: "6 or more" },
];
const returnColor = (count) => RETURN_LEVELS.find((level) => (count || 0) <= level.max).color;

const REPEAT_LABEL = { daily: "Every day", weekly: "Every week", monthly: "Every month", yearly: "Every year" };

const parse = (value) => new Date(String(value).replace(" ", "T"));

const canEditCalendar = () => {
  const user = window.user || {};
  const privileges = user.privileges || {};
  const granted = (v) => v === true || v === 1 || v === "1" || v === "true" || v === "Yes" || v === "yes";
  return granted(privileges.calendar_edit) || canManageClinics(user);
};

// Range of days the current view shows.
const visibleRange = (view, date) => {
  if (view === "month") {
    return [startOfWeek(startOfMonth(date), WEEK), endOfWeek(endOfMonth(date), WEEK)];
  }
  if (view === "week") return [startOfWeek(date, WEEK), endOfWeek(date, WEEK)];
  if (view === "day") return [startOfDay(date), startOfDay(date)];
  return [startOfDay(date), addDays(startOfDay(date), 30)];
};

const daysBetween = (from, to) => {
  const days = [];
  for (let d = from; d <= to; d = addDays(d, 1)) days.push(d);
  return days;
};

const occursOn = (item, day) => {
  const start = startOfDay(item._start);
  const end = startOfDay(item._end);
  return day >= start && day <= end;
};

const timeLabel = (date) => format(date, date.getMinutes() ? "h:mm a" : "h a");

const whenText = (item) => {
  if (item.all_day) {
    const days = differenceInCalendarDays(item._end, item._start);
    return days > 0
      ? `${format(item._start, "EEE, d MMM")} - ${format(item._end, "EEE, d MMM yyyy")}`
      : format(item._start, "EEEE, d MMMM yyyy");
  }
  if (isSameDay(item._start, item._end)) {
    return `${format(item._start, "EEEE, d MMMM")} · ${timeLabel(item._start)} - ${timeLabel(item._end)}`;
  }
  return `${format(item._start, "d MMM, h:mm a")} - ${format(item._end, "d MMM yyyy, h:mm a")}`;
};

// Side-by-side columns for timed events that overlap on one day.
const layoutDay = (items, day) => {
  const dayStart = startOfDay(day).getTime();
  const dayEnd = dayStart + 24 * 3600 * 1000;
  const blocks = items
    .map((item) => ({
      item,
      top: Math.max(item._start.getTime(), dayStart),
      bottom: Math.min(Math.max(item._end.getTime(), item._start.getTime() + 30 * 60 * 1000), dayEnd),
    }))
    .sort((a, b) => a.top - b.top || b.bottom - a.bottom);

  const result = [];
  let cluster = [];
  let clusterEnd = 0;
  const flush = () => {
    const columns = [];
    cluster.forEach((block) => {
      let col = columns.findIndex((end) => end <= block.top);
      if (col === -1) {
        col = columns.length;
        columns.push(0);
      }
      columns[col] = block.bottom;
      block.col = col;
    });
    cluster.forEach((block) => result.push({ ...block, cols: columns.length }));
    cluster = [];
  };
  blocks.forEach((block) => {
    if (cluster.length && block.top >= clusterEnd) flush();
    cluster.push(block);
    clusterEnd = Math.max(clusterEnd, block.bottom);
  });
  if (cluster.length) flush();

  return result.map((block) => ({
    ...block,
    y: ((block.top - dayStart) / 3600000) * HOUR_HEIGHT,
    h: Math.max(((block.bottom - block.top) / 3600000) * HOUR_HEIGHT, 20),
  }));
};

const MiniMonth = ({ date, selected, onPick }) => {
  const [month, setMonth] = useState(startOfMonth(date));
  useEffect(() => setMonth(startOfMonth(date)), [date]);
  const days = daysBetween(startOfWeek(month, WEEK), endOfWeek(endOfMonth(month), WEEK));
  return (
    <Box>
      <Stack direction="row" alignItems="center" justifyContent="space-between" mb={0.5}>
        <Typography variant="body2" fontWeight={700} pl={1}>
          {format(month, "MMMM yyyy")}
        </Typography>
        <Box>
          <IconButton size="small" onClick={() => setMonth(addMonths(month, -1))}>
            <PrevIcon fontSize="small" />
          </IconButton>
          <IconButton size="small" onClick={() => setMonth(addMonths(month, 1))}>
            <NextIcon fontSize="small" />
          </IconButton>
        </Box>
      </Stack>
      <Box sx={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", textAlign: "center" }}>
        {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
          <Typography key={i} variant="caption" color="text.secondary" sx={{ py: 0.5 }}>
            {d}
          </Typography>
        ))}
        {days.map((day) => {
          const today = isToday(day);
          const picked = isSameDay(day, selected);
          return (
            <Box
              key={day.toISOString()}
              component="button"
              type="button"
              onClick={() => onPick(day)}
              sx={{
                border: 0,
                cursor: "pointer",
                width: 28,
                height: 28,
                mx: "auto",
                my: 0.25,
                borderRadius: "50%",
                fontSize: 12,
                fontFamily: "inherit",
                fontWeight: today || picked ? 700 : 400,
                color: today ? "primary.contrastText" : isSameMonth(day, month) ? "text.primary" : "text.disabled",
                bgcolor: today ? "primary.main" : picked ? (t) => alpha(t.palette.primary.main, 0.15) : "transparent",
                "&:hover": { bgcolor: today ? "primary.dark" : "action.hover" },
              }}
            >
              {format(day, "d")}
            </Box>
          );
        })}
      </Box>
    </Box>
  );
};

const EventChip = ({ item, onClick, showTime = true }) => {
  const timed = !item.all_day;
  return (
    <Box
      onClick={(e) => {
        e.stopPropagation();
        onClick(e, item);
      }}
      sx={{
        display: "flex",
        alignItems: "center",
        gap: 0.5,
        px: 0.75,
        py: "1px",
        mb: "2px",
        borderRadius: 1,
        fontSize: 12,
        lineHeight: "18px",
        cursor: "pointer",
        overflow: "hidden",
        whiteSpace: "nowrap",
        textOverflow: "ellipsis",
        ...(timed
          ? { color: "text.primary", "&:hover": { bgcolor: "action.hover" } }
          : item.source === "return"
          ? {
              bgcolor: alpha(item.color, 0.12),
              color: item.color,
              borderLeft: `3px solid ${item.color}`,
              borderRadius: "0 4px 4px 0",
              "&:hover": { bgcolor: alpha(item.color, 0.2) },
            }
          : { bgcolor: item.color, color: "#fff", "&:hover": { filter: "brightness(0.92)" } }),
      }}
    >
      {timed ? (
        <Box sx={{ width: 8, height: 8, borderRadius: "50%", bgcolor: item.color, flexShrink: 0 }} />
      ) : null}
      {timed && showTime ? (
        <Box component="span" sx={{ color: "text.secondary", flexShrink: 0 }}>
          {timeLabel(item._start).toLowerCase()}
        </Box>
      ) : null}
      <Box component="span" sx={{ overflow: "hidden", textOverflow: "ellipsis", fontWeight: timed ? 600 : 600 }}>
        {item.title}
      </Box>
    </Box>
  );
};

const Calendar = () => {
  const theme = useTheme();
  const navigate = useNavigate();
  const addToast = useToast();
  const modalRef = useRef();
  const scrollRef = useRef();
  const small = useMediaQuery(theme.breakpoints.down("md"));

  const [date, setDate] = useState(new Date());
  const [view, setView] = useState(small ? "agenda" : "month");
  const [shown, setShown] = useState({ event: true, appointment: true, return: true });
  const [popover, setPopover] = useState(null);
  const [now, setNow] = useState(new Date());
  const editable = canEditCalendar();

  const [from, to] = visibleRange(view, date);

  const { data, loading, error, handleFetch } = useFetch(
    "api/office-calendar/feed",
    { start_date: format(from, "yyyy-MM-dd"), end_date: format(to, "yyyy-MM-dd") },
    true,
    { items: [], sources: { event: true } },
    (response) => response.data.data
  );

  useEffect(() => {
    document.title = `Office Calendar - ${window.APP_NAME}`;
    const timer = window.setInterval(() => setNow(new Date()), 60000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (error) addToast({ message: formatError(error), severity: "error" });
  }, [error]);

  // Week and day views open at 7 am, like most of the working day.
  useEffect(() => {
    if ((view === "week" || view === "day") && scrollRef.current) {
      scrollRef.current.scrollTop = HOUR_HEIGHT * 7 - 12;
    }
  }, [view]);

  const sources = SOURCES.filter((s) => data?.sources?.[s.key]);

  const items = useMemo(
    () =>
      (data?.items || [])
        .filter((item) => shown[item.source] !== false)
        .map((item) => ({
          ...item,
          ...(item.source === "return" ? { color: returnColor(item.count) } : {}),
          _start: parse(item.start),
          _end: parse(item.end),
        })),
    [data, shown]
  );

  const itemsOn = (day) => items.filter((item) => occursOn(item, day));

  const move = (step) => {
    if (view === "month") setDate(addMonths(date, step));
    else if (view === "week") setDate(addWeeks(date, step));
    else if (view === "day") setDate(addDays(date, step));
    else setDate(addDays(date, step * 30));
  };

  const title =
    view === "month"
      ? format(date, "MMMM yyyy")
      : view === "day"
      ? format(date, "EEEE, d MMMM yyyy")
      : isSameMonth(from, to)
      ? `${format(from, "d")} - ${format(to, "d MMMM yyyy")}`
      : `${format(from, "d MMM")} - ${format(to, "d MMM yyyy")}`;

  const openCreate = (when) => {
    if (!editable) return;
    setPopover(null);
    modalRef.current.open(
      "Create Event",
      <CreateEvent initialDate={when} modal={modalRef.current} fetchEvents={handleFetch} />,
      "md"
    );
  };

  const openEdit = (item) => {
    setPopover(null);
    modalRef.current.open(
      "Edit Event",
      <EditEvent event={item.raw} modal={modalRef.current} fetchEvents={handleFetch} />,
      "md"
    );
  };

  const showItem = (e, item) => setPopover({ anchor: e.currentTarget, item });

  const atNine = (day) => {
    const d = startOfDay(day);
    d.setHours(9);
    return d;
  };

  /* ---------- Month ---------- */
  const renderMonth = () => {
    const days = daysBetween(from, to);
    const weeks = days.length / 7;
    return (
      <Box sx={{ display: "flex", flexDirection: "column", height: "100%" }}>
        <Box sx={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", borderBottom: 1, borderColor: "divider" }}>
          {days.slice(0, 7).map((day) => (
            <Typography
              key={day.toISOString()}
              variant="caption"
              fontWeight={700}
              color="text.secondary"
              sx={{ textAlign: "center", py: 1, textTransform: "uppercase", letterSpacing: 0.5 }}
            >
              {format(day, "EEE")}
            </Typography>
          ))}
        </Box>
        <Box
          sx={{
            flexGrow: 1,
            display: "grid",
            gridTemplateColumns: "repeat(7, 1fr)",
            gridTemplateRows: `repeat(${weeks}, minmax(116px, 1fr))`,
          }}
        >
          {days.map((day, index) => {
            const list = itemsOn(day).sort((a, b) => Number(b.all_day) - Number(a.all_day) || a._start - b._start);
            const visible = list.slice(0, 3);
            const extra = list.length - visible.length;
            const today = isToday(day);
            return (
              <Box
                key={day.toISOString()}
                onClick={() => openCreate(atNine(day))}
                sx={{
                  borderRight: (index + 1) % 7 ? 1 : 0,
                  borderBottom: index < days.length - 7 ? 1 : 0,
                  borderColor: "divider",
                  p: 0.5,
                  minWidth: 0,
                  cursor: editable ? "pointer" : "default",
                  bgcolor: isSameMonth(day, date) ? "background.paper" : (t) => alpha(t.palette.text.primary, 0.02),
                  "&:hover": editable ? { bgcolor: (t) => alpha(t.palette.primary.main, 0.03) } : {},
                }}
              >
                <Box sx={{ textAlign: "center", mb: 0.5 }}>
                  <Box
                    component="span"
                    onClick={(e) => {
                      e.stopPropagation();
                      setDate(day);
                      setView("day");
                    }}
                    sx={{
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      minWidth: 26,
                      height: 26,
                      px: 0.5,
                      borderRadius: 13,
                      fontSize: 12,
                      fontWeight: today ? 700 : 500,
                      cursor: "pointer",
                      color: today ? "primary.contrastText" : isSameMonth(day, date) ? "text.primary" : "text.disabled",
                      bgcolor: today ? "primary.main" : "transparent",
                      "&:hover": { bgcolor: today ? "primary.dark" : "action.hover" },
                    }}
                  >
                    {day.getDate() === 1 ? format(day, "d MMM") : format(day, "d")}
                  </Box>
                </Box>
                {visible.map((item) => (
                  <EventChip key={item.key} item={item} onClick={showItem} />
                ))}
                {extra > 0 ? (
                  <Typography
                    variant="caption"
                    fontWeight={600}
                    onClick={(e) => {
                      e.stopPropagation();
                      setDate(day);
                      setView("day");
                    }}
                    sx={{ display: "block", px: 0.75, cursor: "pointer", color: "text.secondary", "&:hover": { color: "text.primary" } }}
                  >
                    {extra} more
                  </Typography>
                ) : null}
              </Box>
            );
          })}
        </Box>
      </Box>
    );
  };

  /* ---------- Week & Day ---------- */
  const renderTimeGrid = () => {
    const days = daysBetween(from, to);
    const cols = `56px repeat(${days.length}, 1fr)`;
    const nowTop = (now.getHours() + now.getMinutes() / 60) * HOUR_HEIGHT;
    return (
      <Box sx={{ display: "flex", flexDirection: "column", height: "100%" }}>
        {/* Day headings and all-day events */}
        <Box sx={{ display: "grid", gridTemplateColumns: cols, borderBottom: 1, borderColor: "divider", pr: "8px" }}>
          <Box />
          {days.map((day) => {
            const today = isToday(day);
            const allDay = itemsOn(day).filter((item) => item.all_day);
            return (
              <Box key={day.toISOString()} sx={{ borderLeft: 1, borderColor: "divider", px: 0.5, pb: 0.5, minWidth: 0 }}>
                <Box sx={{ textAlign: "center", py: 1 }}>
                  <Typography
                    variant="caption"
                    fontWeight={700}
                    sx={{ textTransform: "uppercase", color: today ? "primary.main" : "text.secondary" }}
                  >
                    {format(day, "EEE")}
                  </Typography>
                  <Box
                    onClick={() => {
                      setDate(day);
                      setView("day");
                    }}
                    sx={{
                      mx: "auto",
                      width: 40,
                      height: 40,
                      borderRadius: "50%",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: 20,
                      cursor: "pointer",
                      color: today ? "primary.contrastText" : "text.primary",
                      bgcolor: today ? "primary.main" : "transparent",
                      "&:hover": { bgcolor: today ? "primary.dark" : "action.hover" },
                    }}
                  >
                    {format(day, "d")}
                  </Box>
                </Box>
                {allDay.map((item) => (
                  <EventChip key={item.key} item={item} onClick={showItem} />
                ))}
              </Box>
            );
          })}
        </Box>

        {/* Hours */}
        <Box ref={scrollRef} sx={{ flexGrow: 1, overflowY: "scroll", position: "relative" }}>
          <Box sx={{ display: "grid", gridTemplateColumns: cols, position: "relative" }}>
            <Box>
              {HOURS.map((hour) => (
                <Box key={hour} sx={{ height: HOUR_HEIGHT, position: "relative" }}>
                  {hour ? (
                    <Typography
                      variant="caption"
                      color="text.secondary"
                      sx={{ position: "absolute", top: -9, right: 8, fontSize: 10 }}
                    >
                      {format(new Date(2000, 0, 1, hour), "h a")}
                    </Typography>
                  ) : null}
                </Box>
              ))}
            </Box>
            {days.map((day) => {
              const timed = itemsOn(day).filter((item) => !item.all_day);
              return (
                <Box key={day.toISOString()} sx={{ position: "relative", borderLeft: 1, borderColor: "divider" }}>
                  {HOURS.map((hour) => (
                    <Box
                      key={hour}
                      onClick={() => {
                        const when = startOfDay(day);
                        when.setHours(hour);
                        openCreate(when);
                      }}
                      sx={{
                        height: HOUR_HEIGHT,
                        borderBottom: 1,
                        borderColor: "divider",
                        cursor: editable ? "pointer" : "default",
                        "&:hover": editable ? { bgcolor: (t) => alpha(t.palette.primary.main, 0.04) } : {},
                      }}
                    />
                  ))}
                  {layoutDay(timed, day).map(({ item, y, h, col, cols: count }) => (
                    <Box
                      key={item.key}
                      onClick={(e) => showItem(e, item)}
                      sx={{
                        position: "absolute",
                        top: y + 1,
                        height: h - 2,
                        left: `calc(${(col / count) * 100}% + 2px)`,
                        width: `calc(${100 / count}% - 4px)`,
                        bgcolor: item.color,
                        color: "#fff",
                        borderRadius: 1,
                        px: 0.75,
                        py: 0.25,
                        overflow: "hidden",
                        cursor: "pointer",
                        boxShadow: `0 0 0 1px ${theme.palette.background.paper}`,
                        "&:hover": { filter: "brightness(0.92)", zIndex: 2 },
                      }}
                    >
                      <Typography sx={{ fontSize: 12, fontWeight: 700, lineHeight: 1.3 }} noWrap>
                        {item.title}
                      </Typography>
                      {h > 32 ? (
                        <Typography sx={{ fontSize: 11, opacity: 0.9, lineHeight: 1.3 }} noWrap>
                          {timeLabel(item._start)} - {timeLabel(item._end)}
                          {item.location ? `, ${item.location}` : ""}
                        </Typography>
                      ) : null}
                    </Box>
                  ))}
                  {isToday(day) ? (
                    <Box sx={{ position: "absolute", left: 0, right: 0, top: nowTop, zIndex: 3, pointerEvents: "none" }}>
                      <Box sx={{ height: 2, bgcolor: "error.main" }} />
                      <Box
                        sx={{ position: "absolute", left: -6, top: -5, width: 12, height: 12, borderRadius: "50%", bgcolor: "error.main" }}
                      />
                    </Box>
                  ) : null}
                </Box>
              );
            })}
          </Box>
        </Box>
      </Box>
    );
  };

  /* ---------- Agenda ---------- */
  const renderAgenda = () => {
    const days = daysBetween(from, to).filter((day) => itemsOn(day).length);
    if (!days.length) {
      return (
        <Box sx={{ p: 6, textAlign: "center" }}>
          <Typography color="text.secondary">
            Nothing scheduled from {format(from, "d MMM")} to {format(to, "d MMM yyyy")}.
          </Typography>
        </Box>
      );
    }
    return (
      <Box sx={{ overflowY: "auto", height: "100%" }}>
        {days.map((day) => (
          <Stack
            key={day.toISOString()}
            direction="row"
            spacing={2}
            sx={{ px: 2, py: 1.5, borderBottom: 1, borderColor: "divider" }}
          >
            <Box sx={{ width: 72, flexShrink: 0, textAlign: "center" }}>
              <Typography variant="h5" fontWeight={700} color={isToday(day) ? "primary.main" : "text.primary"}>
                {format(day, "d")}
              </Typography>
              <Typography variant="caption" color="text.secondary" sx={{ textTransform: "uppercase" }}>
                {format(day, "MMM, EEE")}
              </Typography>
            </Box>
            <Box sx={{ flexGrow: 1, minWidth: 0 }}>
              {itemsOn(day)
                .sort((a, b) => Number(b.all_day) - Number(a.all_day) || a._start - b._start)
                .map((item) => (
                  <Stack
                    key={item.key}
                    direction="row"
                    spacing={1.5}
                    alignItems="center"
                    onClick={(e) => showItem(e, item)}
                    sx={{ py: 0.75, px: 1, borderRadius: 1, cursor: "pointer", "&:hover": { bgcolor: "action.hover" } }}
                  >
                    <Box sx={{ width: 10, height: 10, borderRadius: "50%", bgcolor: item.color, flexShrink: 0 }} />
                    <Typography variant="body2" color="text.secondary" sx={{ width: 130, flexShrink: 0 }}>
                      {item.all_day ? "All day" : `${timeLabel(item._start)} - ${timeLabel(item._end)}`}
                    </Typography>
                    <Typography variant="body2" fontWeight={600} noWrap>
                      {item.title}
                    </Typography>
                    {item.location ? (
                      <Typography variant="body2" color="text.secondary" noWrap>
                        · {item.location}
                      </Typography>
                    ) : null}
                  </Stack>
                ))}
            </Box>
          </Stack>
        ))}
      </Box>
    );
  };

  const upcoming = items
    .filter((item) => item.source !== "return" && item._end >= now)
    .slice(0, 5);

  const selected = popover?.item;

  return (
    <Page breadcrumbs={[{ title: "Home" }, { title: "Office Calendar" }]}>
      <Card sx={{ overflow: "hidden" }}>
        {/* Toolbar */}
        <Stack
          direction="row"
          alignItems="center"
          flexWrap="wrap"
          gap={1.5}
          sx={{ px: 2, py: 1.5, borderBottom: 1, borderColor: "divider" }}
        >
          <Button variant="outlined" onClick={() => setDate(new Date())}>
            Today
          </Button>
          <Box>
            <Tooltip title="Previous">
              <IconButton onClick={() => move(-1)}>
                <PrevIcon />
              </IconButton>
            </Tooltip>
            <Tooltip title="Next">
              <IconButton onClick={() => move(1)}>
                <NextIcon />
              </IconButton>
            </Tooltip>
          </Box>
          <Typography variant="h6" fontWeight={700} sx={{ flexGrow: 1, minWidth: 180 }}>
            {title}
          </Typography>
          <Tooltip title="Refresh">
            <span>
              <IconButton onClick={handleFetch} disabled={loading}>
                <RefreshIcon />
              </IconButton>
            </span>
          </Tooltip>
          <ToggleButtonGroup
            size="small"
            exclusive
            value={view}
            onChange={(e, value) => value && setView(value)}
            sx={{ "& .MuiToggleButton-root": { px: 1.75, textTransform: "none", fontWeight: 600 } }}
          >
            <ToggleButton value="day">Day</ToggleButton>
            <ToggleButton value="week">Week</ToggleButton>
            <ToggleButton value="month">Month</ToggleButton>
            <ToggleButton value="agenda">Agenda</ToggleButton>
          </ToggleButtonGroup>
        </Stack>

        <Grid container>
          {/* Side panel */}
          <Grid
            size={{ xs: 12, md: 3, lg: 2.5 }}
            sx={{ borderRight: { md: 1 }, borderColor: { md: "divider" }, p: 2, display: { xs: "none", md: "block" } }}
          >
            {editable ? (
              <Button
                variant="contained"
                size="large"
                startIcon={<AddIcon />}
                onClick={() => openCreate(atNine(date))}
                sx={{ mb: 2.5, borderRadius: 4, px: 3 }}
              >
                Create
              </Button>
            ) : null}
            <MiniMonth
              date={date}
              selected={date}
              onPick={(day) => {
                setDate(day);
                if (view === "agenda") setView("day");
              }}
            />
            <Divider sx={{ my: 2 }} />
            <Typography variant="body2" fontWeight={700} mb={0.5}>
              Calendars
            </Typography>
            {sources.map((source) => (
              <Stack key={source.key} direction="row" alignItems="center">
                <Checkbox
                  size="small"
                  checked={shown[source.key] !== false}
                  onChange={(e) => setShown({ ...shown, [source.key]: e.target.checked })}
                  sx={{ color: source.color, "&.Mui-checked": { color: source.color } }}
                />
                <Typography variant="body2">{source.label}</Typography>
              </Stack>
            ))}
            {sources.some((s) => s.key === "return") && shown.return !== false ? (
              <Stack spacing={0.5} sx={{ pl: 5, mt: 0.5 }}>
                {RETURN_LEVELS.map((level) => (
                  <Stack key={level.label} direction="row" spacing={1} alignItems="center">
                    <Box sx={{ width: 10, height: 10, bgcolor: level.color, borderRadius: "0 3px 3px 0" }} />
                    <Typography variant="caption" color="text.secondary">
                      {level.label}
                    </Typography>
                  </Stack>
                ))}
              </Stack>
            ) : null}
            <Divider sx={{ my: 2 }} />
            <Typography variant="body2" fontWeight={700} mb={1}>
              Coming up
            </Typography>
            {upcoming.length ? (
              upcoming.map((item) => (
                <Stack
                  key={item.key}
                  direction="row"
                  spacing={1}
                  onClick={(e) => showItem(e, item)}
                  sx={{ py: 0.75, cursor: "pointer", borderRadius: 1, "&:hover": { bgcolor: "action.hover" } }}
                >
                  <Box sx={{ width: 4, borderRadius: 2, bgcolor: item.color, flexShrink: 0 }} />
                  <Box sx={{ minWidth: 0 }}>
                    <Typography variant="body2" fontWeight={600} noWrap>
                      {item.title}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {format(item._start, "EEE d MMM")}
                      {item.all_day ? "" : ` · ${timeLabel(item._start)}`}
                    </Typography>
                  </Box>
                </Stack>
              ))
            ) : (
              <Typography variant="caption" color="text.secondary">
                Nothing in this view.
              </Typography>
            )}
          </Grid>

          {/* Calendar body */}
          <Grid size={{ xs: 12, md: 9, lg: 9.5 }} sx={{ height: { xs: "auto", md: "calc(100vh - 230px)" }, minHeight: 560 }}>
            {loading ? (
              <Box sx={{ height: 3, bgcolor: (t) => alpha(t.palette.primary.main, 0.3) }} />
            ) : null}
            {view === "month" ? renderMonth() : view === "agenda" ? renderAgenda() : renderTimeGrid()}
          </Grid>
        </Grid>
      </Card>

      {editable && small ? (
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={() => openCreate(atNine(date))}
          sx={{ position: "fixed", right: 24, bottom: 24, borderRadius: 6, px: 3, py: 1.5, zIndex: 10 }}
        >
          Create
        </Button>
      ) : null}

      {/* Event details, like the card that opens on an event in Google Calendar */}
      <Popover
        open={!!popover}
        anchorEl={popover?.anchor}
        onClose={() => setPopover(null)}
        anchorOrigin={{ vertical: "center", horizontal: "right" }}
        transformOrigin={{ vertical: "center", horizontal: "left" }}
        slotProps={{ paper: { sx: { width: 380, maxWidth: "92vw", borderRadius: 2, boxShadow: 8 } } }}
      >
        {selected ? (
          <Box sx={{ p: 2 }}>
            <Stack direction="row" justifyContent="flex-end" spacing={0.5} mb={1}>
              {selected.source === "event" && editable ? (
                <Tooltip title="Edit event">
                  <IconButton size="small" onClick={() => openEdit(selected)}>
                    <EditIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
              ) : null}
              {selected.source !== "event" ? (
                <Tooltip title="Open list">
                  <IconButton
                    size="small"
                    onClick={() =>
                      navigate(
                        selected.source === "appointment"
                          ? "/external-links/website-appointments"
                          : "/reception/to-return/patients"
                      )
                    }
                  >
                    <OpenIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
              ) : null}
              <IconButton size="small" onClick={() => setPopover(null)}>
                <CloseIcon fontSize="small" />
              </IconButton>
            </Stack>
            <Stack direction="row" spacing={1.5} alignItems="flex-start">
              <Box sx={{ width: 14, height: 14, borderRadius: 1, bgcolor: selected.color, mt: 0.75, flexShrink: 0 }} />
              <Box sx={{ minWidth: 0 }}>
                <Typography variant="h6" fontWeight={700} sx={{ lineHeight: 1.3, wordBreak: "break-word" }}>
                  {selected.title}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {whenText(selected)}
                </Typography>
                <Stack direction="row" spacing={0.5} mt={1} flexWrap="wrap">
                  <Chip size="small" label={selected.event_type || SOURCES.find((s) => s.key === selected.source)?.label} />
                  {selected.status ? <Chip size="small" variant="outlined" label={selected.status} /> : null}
                </Stack>
              </Box>
            </Stack>
            <Stack spacing={1.25} mt={2} sx={{ "& svg": { color: "text.secondary" } }}>
              {selected.is_recurring && REPEAT_LABEL[selected.recurring_pattern] ? (
                <Stack direction="row" spacing={1.5} alignItems="center">
                  <RepeatIcon fontSize="small" />
                  <Typography variant="body2">{REPEAT_LABEL[selected.recurring_pattern]}</Typography>
                </Stack>
              ) : null}
              {selected.location ? (
                <Stack direction="row" spacing={1.5} alignItems="center">
                  {selected.source === "appointment" ? <PhoneIcon fontSize="small" /> : <PlaceIcon fontSize="small" />}
                  <Typography variant="body2">{selected.location}</Typography>
                </Stack>
              ) : null}
              {selected.description ? (
                <Stack direction="row" spacing={1.5} alignItems="flex-start">
                  <NotesIcon fontSize="small" />
                  <Typography variant="body2" sx={{ whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
                    {selected.description}
                  </Typography>
                </Stack>
              ) : null}
              {selected.created_by ? (
                <Stack direction="row" spacing={1.5} alignItems="center">
                  <PersonIcon fontSize="small" />
                  <Typography variant="body2">Created by {selected.created_by}</Typography>
                </Stack>
              ) : null}
            </Stack>
          </Box>
        ) : null}
      </Popover>

      <Modal ref={modalRef} />
    </Page>
  );
};

export default Calendar;
