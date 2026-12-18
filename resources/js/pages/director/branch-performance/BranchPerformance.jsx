import React, { useEffect, useMemo, useState } from "react";
import {
  Box,
  Button,
  ToggleButton,
  ToggleButtonGroup,
  Card,
  CardContent,
  CardHeader,
  Chip,
  Divider,
  Grid,
  LinearProgress,
  Stack,
  Tooltip,
  Typography,
} from "@mui/material";
import { useTheme } from "@mui/material/styles";
import ArrowUpIcon from "@mui/icons-material/ArrowUpwardRounded";
import ArrowDownIcon from "@mui/icons-material/ArrowDownwardRounded";
import TrophyIcon from "@mui/icons-material/EmojiEventsRounded";
import {
  AccountBalanceWalletRounded as NetProfitIcon,
  AttachMoneyRounded as RevenueIcon,
  GroupRounded as PatientsIcon,
  LeaderboardRounded as RankingIcon,
  MoneyOffRounded as ExpensesIcon,
  ShoppingCartRounded as StockIcon,
  PendingActionsRounded as PendingIcon,
  ShowChartRounded as TrendIcon,
  StorefrontRounded as BranchIcon,
  TrendingUpRounded as GrowthIcon,
  VisibilityRounded as GlassIcon,
  PersonRounded as PerPatientIcon,
  Inventory2Rounded as ItemsIcon,
} from "@mui/icons-material";
import { blue, cyan, orange, purple, red, teal, amber } from "@mui/material/colors";

import Page, { Header as PageHeader } from "../../../components/Page";
import Table from "../../../components/Table";
import DatePicker from "../../../components/DatePicker";
import ChartWrapper from "../../../components/ChartWrapper";
import InfoCard from "../../dashboard/InfoCard";

import { useFetch, useToast } from "../../../hooks";
import { formatDateForDb, formatError, numberFormat } from "../../../helpers";
import { openClinic } from "../../../helpers/activeClinic";

import {
  BRANCH_COLORS,
  OTHER_COLOR,
  money,
  percent,
  startOfMonth,
  RANGES,
  activeRange,
  Change,
  Section,
  TwoLines,
  BranchDot,
} from "./common";
import BranchDetail from "./BranchDetail";
import Select from "../../../components/Select";

const BranchPerformance = () => {
  const theme = useTheme();
  const addToast = useToast();
  const mode = theme.palette.mode === "dark" ? "dark" : "light";

  const [params, setParams] = useState({
    start_date: startOfMonth(),
    end_date: new Date(),
    branch_id: "all",
  });

  const { data, loading, error } = useFetch(
    "api/director/branch-performance",
    {
      start_date: params.start_date
        ? formatDateForDb(params.start_date)
        : undefined,
      end_date: params.end_date ? formatDateForDb(params.end_date) : undefined,
      branch_id: params.branch_id !== "all" ? params.branch_id : undefined,
    },
    true,
    { clinics: [], trend: { labels: [], revenue: {} }, score_parts: {} },
    (response) => response.data.data
  );

  useEffect(() => {
    document.title = `Branch Performance - ${window.APP_NAME}`;
  }, []);

  useEffect(() => {
    if (error) {
      addToast({ message: formatError(error), severity: "error" });
    }
  }, [error]);

  const colorOf = useMemo(() => {
    const map = {};
    (data.clinics || []).forEach((clinic, index) => {
      map[clinic.id] = BRANCH_COLORS[mode][index] || OTHER_COLOR[mode];
    });
    return (id) => map[id] || OTHER_COLOR[mode];
  }, [data.clinics, mode]);

  const clinics = data.clinics || [];
  const branchClinic =
    params.branch_id !== "all"
      ? clinics.find((c) => String(c.id) === String(params.branch_id))
      : null;
  const ranked = [...clinics]
    .filter((c) => c.rank)
    .sort((a, b) => a.rank - b.rank);
  const unranked = clinics.filter((c) => !c.rank);
  const best = ranked[0];

  const leader = (
    field,
    { label, icon, format = money, lowest = false } = {}
  ) => {
    const candidates = clinics.filter(
      (c) =>
        c.status === "Active" &&
        c.figures[field] !== null &&
        c.figures[field] !== undefined
    );
    if (!candidates.length) return null;
    const winner = candidates.reduce((a, b) =>
      lowest
        ? b.figures[field] < a.figures[field]
          ? b
          : a
        : b.figures[field] > a.figures[field]
          ? b
          : a
    );
    if (!lowest && !(winner.figures[field] > 0)) return null;
    return {
      label,
      icon,
      clinic: winner,
      value: format(winner.figures[field]),
    };
  };

  const highlights = [
    leader("revenue", { label: "Highest Revenue", icon: <RevenueIcon /> }),
    leader("net", { label: "Best Net Profit", icon: <NetProfitIcon /> }),
    leader("patients_seen", {
      label: "Most Patients Seen",
      format: numberFormat,
      icon: <PatientsIcon />,
    }),
    leader("revenue_growth", {
      label: "Fastest Revenue Growth",
      format: (v) => `${v > 0 ? "+" : ""}${v}%`,
      icon: <GrowthIcon />,
    }),
    leader("glass_conversion", {
      label: "Best Glass Conversion",
      format: percent,
      icon: <GlassIcon />,
    }),
    leader("revenue_per_patient", {
      label: "Top Revenue per Patient",
      icon: <PerPatientIcon />,
    }),
  ].filter(Boolean);

  const total = (field) =>
    clinics.reduce((sum, c) => sum + (c.figures?.[field] || 0), 0);
  const totals = [
    ["Total Revenue", money(total("revenue")), <RevenueIcon />, cyan[500]],
    ["Total Expenses", money(total("expenses")), <ExpensesIcon />, red[500]],
    // Stock bought for resale: money spent, but not a running cost, so not in net profit.
    ["Stock Purchases", money(total("stock_purchases")), <StockIcon />, purple[400]],
    [
      "Net Profit",
      money(total("net")),
      <NetProfitIcon />,
      total("net") >= 0 ? teal[500] : orange[500],
    ],
    [
      "Patients Seen",
      numberFormat(total("patients_seen")),
      <PatientsIcon />,
      blue[500],
    ],
    [
      "Pending Bills",
      money(total("pending_bills")),
      <PendingIcon />,
      orange[500],
    ],
  ];

  // ---- charts -----------------------------------------------------------------------------
  const textSecondary = theme.palette.text.secondary;
  const gridColor = theme.palette.divider;
  const surface = theme.palette.background.paper;
  const baseOptions = {
    chart: {
      fontFamily: theme.typography.fontFamily,
      background: "transparent",
      toolbar: { show: false },
      zoom: { enabled: false },
    },
    theme: { mode },
    grid: {
      borderColor: gridColor,
      strokeDashArray: 3,
      xaxis: { lines: { show: false } },
    },
    dataLabels: { enabled: false },
    tooltip: { theme: mode, y: { formatter: (v) => money(v) } },
    legend: {
      labels: { colors: textSecondary },
      markers: { width: 10, height: 10, radius: 10 },
    },
  };

  const trendLabels = (data.trend?.labels || []).map((label) => {
    const d = new Date(label.length === 7 ? `${label}-01` : label);
    return data.trend?.interval === "month"
      ? d.toLocaleDateString(undefined, { month: "short", year: "2-digit" })
      : d.toLocaleDateString(undefined, { day: "2-digit", month: "short" });
  });
  // Branches with no money collected in the period would only add a flat line at zero.
  const trendClinics = clinics.filter((c) =>
    (data.trend?.revenue?.[c.id] || []).some((v) => v > 0)
  );

  const branchBar = (field, format = money) => ({
    options: {
      ...baseOptions,
      colors: clinics.map((c) => colorOf(c.id)),
      plotOptions: {
        bar: {
          distributed: true,
          borderRadius: 4,
          borderRadiusApplication: "end",
          columnWidth: "45%",
        },
      },
      stroke: { show: true, width: 2, colors: [surface] },
      legend: { show: false },
      xaxis: {
        categories: clinics.map((c) => c.name),
        labels: { style: { colors: textSecondary } },
        axisBorder: { show: false },
        axisTicks: { show: false },
      },
      yaxis: {
        labels: {
          style: { colors: textSecondary },
          formatter: (v) => format(v),
        },
      },
      tooltip: {
        theme: mode,
        y: { formatter: (v) => format(v), title: { formatter: () => "" } },
      },
    },
    series: [{ name: field, data: clinics.map((c) => c.figures[field] || 0) }],
  });

  const scoreTooltip = (clinic) => (
    <Box sx={{ p: 0.5 }}>
      <Typography
        variant="caption"
        display="block"
        fontWeight={700}
      >
        Score parts (100 = best branch)
      </Typography>
      {Object.entries(data.score_parts || {}).map(([key, label]) => (
        <Typography
          variant="caption"
          display="block"
          key={key}
        >
          {label}: {clinic.score_parts?.[key] ?? "-"}
        </Typography>
      ))}
    </Box>
  );

  const columns = [
    {
      field: "rank",
      headerName: "Rank",
      renderCell: (c) =>
        c.rank ? (
          <Stack
            direction="row"
            spacing={0.5}
            alignItems="center"
          >
            {c.rank === 1 ? (
              <TrophyIcon
                fontSize="small"
                sx={{ color: "warning.main" }}
                titleAccess="Best branch"
              />
            ) : null}
            <Typography fontWeight={700}>#{c.rank}</Typography>
          </Stack>
        ) : (
          <Typography
            variant="caption"
            color="text.secondary"
          >
            {c.status !== "Active" ? c.status : "no activity"}
          </Typography>
        ),
    },
    {
      field: "name",
      headerName: "Branch",
      renderCell: (c) => (
        <Stack
          direction="row"
          spacing={1}
          alignItems="center"
        >
          <BranchDot color={colorOf(c.id)} />
          <Typography
            variant="body2"
            fontWeight={600}
          >
            {c.name}
          </Typography>
        </Stack>
      ),
    },
    {
      field: "score",
      headerName: "Score",
      renderCell: (c) =>
        c.score === null ? (
          "-"
        ) : (
          <Tooltip title={scoreTooltip(c)}>
            <Box sx={{ minWidth: 90 }}>
              <Typography
                variant="body2"
                fontWeight={700}
              >
                {c.score} / 100
              </Typography>
              <LinearProgress
                variant="determinate"
                value={c.score}
                sx={{ height: 4, borderRadius: 2 }}
              />
            </Box>
          </Tooltip>
        ),
    },
    ...[
      ["revenue", "Revenue", money],
      ["expenses", "Expenses", money, true],
      ["stock_purchases", "Stock Purchases", money, true],
      ["net", "Net Profit", money],
      ["patients_seen", "Patients Seen", numberFormat],
    ].map(([field, headerName, format, inverse]) => ({
      field,
      headerName,
      renderCell: (c) => (
        <Box>
          <Typography
            variant="body2"
            color={c.figures[field] < 0 ? "error" : "text.primary"}
          >
            {format(c.figures[field])}
          </Typography>
          <Change
            value={c.change?.[field]}
            inverse={inverse}
          />
        </Box>
      ),
    })),
    {
      field: "margin",
      headerName: "Margin",
      valueGetter: (c) => percent(c.figures.margin),
    },
    {
      field: "new_patients",
      headerName: "New",
      valueGetter: (c) => numberFormat(c.figures.new_patients),
    },
    {
      field: "returning_patients",
      headerName: "Returning",
      valueGetter: (c) => numberFormat(c.figures.returning_patients),
    },
    {
      field: "consultations",
      headerName: "Consultations",
      valueGetter: (c) => numberFormat(c.figures.consultations),
    },
    {
      field: "glass_conversion",
      headerName: "Glass Conversion",
      valueGetter: (c) => percent(c.figures.glass_conversion),
    },
    {
      field: "revenue_per_patient",
      headerName: "Revenue / Patient",
      valueGetter: (c) => money(c.figures.revenue_per_patient),
    },
    {
      field: "pending_bills",
      headerName: "Pending Bills",
      valueGetter: (c) => money(c.figures.pending_bills),
    },
    {
      field: "employees",
      headerName: "Staff",
      valueGetter: (c) => numberFormat(c.figures.employees),
    },
    {
      field: "revenue_per_employee",
      headerName: "Revenue / Staff",
      valueGetter: (c) => money(c.figures.revenue_per_employee),
    },
    {
      field: "low_stock_items",
      headerName: "Low Stock",
      valueGetter: (c) => numberFormat(c.figures.low_stock_items),
    },
    {
      field: "actions",
      headerName: "",
      renderCell: (c) => (
        <Button
          size="small"
          variant="outlined"
          onClick={() => openClinic(c.id)}
        >
          Open
        </Button>
      ),
    },
  ];

  const periodText =
    data.start_date && data.previous_start_date
      ? `${data.start_date} to ${data.end_date}, compared with ${data.previous_start_date} to ${data.previous_end_date}`
      : "";

  return (
    <Page
      breadcrumbs={[
        { title: "Home" },
        { title: "Dashboard" },
        { title: "Branch Performance" },
      ]}
    >
      <Card
        sx={{
          mb: 4,
          boxShadow: "0 2px 12px rgba(0,0,0,0.08)",
          borderRadius: 2,
        }}
      >
        <PageHeader
          title="Branch Performance"
          subtitle="Which branch did best in the period, and how each one changed since the period before"
        />
        <Divider />
        <CardContent>
          <Grid
            container
            spacing={2}
            alignItems="center"
          >
            {[
              ["start_date", "Start Date"],
              ["end_date", "End Date"],
            ].map(([field, label]) => (
              <Grid
                size={{ xs: 12, sm: 6, md: 2.5 }}
                key={field}
              >
                <DatePicker
                  fullWidth
                  label={label}
                  value={params[field] || null}
                  onChange={(value) =>
                    setParams({
                      ...params,
                      [field]: !isNaN(value) ? value : null,
                    })
                  }
                />
              </Grid>
            ))}
            <Grid size={{ xs: 12, sm: 6, md: 3 }}>
              <Select
                label="Branch"
                fullWidth
                options={[
                  { id: "all", name: "All branches (compare)" },
                  ...(data.clinics || []).map((c) => ({ id: c.id, name: c.name })),
                ]}
                optionsLabel="name"
                optionsValue="id"
                value={params.branch_id}
                onChange={(value) => setParams({ ...params, branch_id: value ?? "all" })}
              />
            </Grid>
            <Grid size={{ xs: 12 }}>
              {/* The selected range stays highlighted; none is when dates are picked by hand. */}
              <ToggleButtonGroup
                exclusive
                size="small"
                color="primary"
                value={activeRange(params.start_date, params.end_date)}
                onChange={(event, label) => {
                  const match = RANGES.find(([l]) => l === label);
                  if (!match) return; // clicking the active one keeps it
                  const [start_date, end_date] = match[1]();
                  setParams({ ...params, start_date, end_date });
                }}
                sx={{ flexWrap: "wrap" }}
              >
                {RANGES.map(([label]) => (
                  <ToggleButton key={label} value={label}>
                    {label}
                  </ToggleButton>
                ))}
              </ToggleButtonGroup>
            </Grid>
          </Grid>
          {periodText ? (
            <Typography
              variant="caption"
              color="text.secondary"
              display="block"
              mt={1.5}
            >
              {periodText}
            </Typography>
          ) : null}
        </CardContent>
        {loading ? <LinearProgress /> : null}
      </Card>

      {branchClinic && data.branch && String(data.branch.id) === String(branchClinic.id) ? (
        <BranchDetail
          clinic={branchClinic}
          branch={data.branch}
          rankedCount={ranked.length}
          scoreParts={data.score_parts || {}}
          color={colorOf(branchClinic.id)}
          periodText={periodText}
          pointsFields={data.change_in_points || []}
        />
      ) : (
        <>
      <Section
        icon={<BranchIcon />}
        title="All Branches"
        subtitle="Totals of every branch for the period"
      >
        <Grid
          container
          spacing={3}
        >
          {totals.map(([title, count, icon, color]) => (
            <Grid
              size={{ xs: 12, sm: 6, md: 4, lg: 2 }}
              key={title}
            >
              <InfoCard
                title={title}
                count={count}
                icon={icon}
                color={color}
              />
            </Grid>
          ))}
        </Grid>
      </Section>

      <Section
        icon={<TrophyIcon />}
        title="Branch Leaders"
        subtitle="Score: average of revenue, net profit, patients seen, revenue growth and glass conversion, each compared with the best branch (100)."
      >
        <Grid
          container
          spacing={3}
        >
          <Grid size={{ xs: 12, sm: 6, md: 3 }}>
            <InfoCard
              title="Best Branch Overall"
              count={
                best ? (
                  <TwoLines
                    value={best.name}
                    branch={`Score ${best.score} / 100`}
                  />
                ) : (
                  "No activity in this period"
                )
              }
              icon={<TrophyIcon />}
              color={amber[600]}
            />
          </Grid>
          {highlights.map((h) => (
            <Grid
              size={{ xs: 12, sm: 6, md: 3 }}
              key={h.label}
            >
              <InfoCard
                title={h.label}
                count={<TwoLines value={h.value} branch={h.clinic.name} />}
                icon={h.icon}
                color={colorOf(h.clinic.id)}
              />
            </Grid>
          ))}
        </Grid>
      </Section>

      {/* Ranking: also the table view of every chart below */}
      <Section
        icon={<RankingIcon />}
        title="Ranking"
        subtitle="Hover a score to see what it is made of. Arrows compare with the previous period."
      >
        <Table
          loading={loading}
          columns={columns}
          items={[...ranked, ...unranked]}
          itemCount={clinics.length}
          page={1}
          pageSize={Math.max(25, clinics.length)}
          onPageChange={() => {}}
          onPageSizeChange={() => {}}
        />
      </Section>

      <Section
        icon={<TrendIcon />}
        title="Trends & Comparison"
      >
        <Grid
          container
          spacing={3}
        >
          <Grid size={{ xs: 12 }}>
            <Card variant="outlined">
              <CardHeader
                title="Revenue Trend"
                subheader={
                  data.trend?.interval === "month"
                    ? "Money collected per month"
                    : "Money collected per day"
                }
              />
              <Divider />
              <CardContent>
                <ChartWrapper
                  type="line"
                  height={320}
                  options={{
                    ...baseOptions,
                    colors: trendClinics.map((c) => colorOf(c.id)),
                    stroke: { width: 2, curve: "straight" },
                    markers: { size: 0, hover: { size: 5 } },
                    xaxis: {
                      categories: trendLabels,
                      labels: {
                        style: { colors: textSecondary },
                        rotate: 0,
                        hideOverlappingLabels: true,
                      },
                      tickAmount: Math.min(trendLabels.length, 10),
                      axisBorder: { show: false },
                      axisTicks: { show: false },
                      tooltip: { enabled: false },
                    },
                    yaxis: {
                      labels: {
                        style: { colors: textSecondary },
                        formatter: (v) => money(v),
                      },
                    },
                    tooltip: {
                      theme: mode,
                      shared: true,
                      intersect: false,
                      y: { formatter: (v) => money(v) },
                    },
                    legend: {
                      ...baseOptions.legend,
                      show: trendClinics.length > 1,
                      position: "top",
                      horizontalAlign: "left",
                    },
                  }}
                  series={trendClinics.map((c) => ({
                    name: c.name,
                    data: data.trend?.revenue?.[c.id] || [],
                  }))}
                />
              </CardContent>
            </Card>
          </Grid>
          {[
            ["revenue", "Revenue by Branch", money],
            ["net", "Net Profit by Branch", money],
            ["patients_seen", "Patients Seen by Branch", numberFormat],
            ["revenue_per_patient", "Revenue per Patient", money],
          ].map(([field, title, format]) => {
            const chart = branchBar(field, format);
            return (
              <Grid
                size={{ xs: 12, md: 6 }}
                key={field}
              >
                <Card
                  variant="outlined"
                  sx={{ height: "100%" }}
                >
                  <CardHeader title={title} />
                  <Divider />
                  <CardContent>
                    <ChartWrapper
                      type="bar"
                      height={260}
                      options={chart.options}
                      series={chart.series}
                    />
                  </CardContent>
                </Card>
              </Grid>
            );
          })}
        </Grid>
      </Section>

      {/* What each branch sells */}
      <Section
        icon={<ItemsIcon />}
        title="What Each Branch Sells"
      >
        <Grid
          container
          spacing={3}
        >
          {clinics.map((c) => {
            const mix = c.sales_by_type || {};
            const total = Object.values(mix).reduce((a, b) => a + b, 0);
            return (
              <Grid
                size={{ xs: 12, md: 6, lg: 4 }}
                key={c.id}
              >
                <Card
                  variant="outlined"
                  sx={{ height: "100%" }}
                >
                  <CardHeader
                    title={
                      <Stack
                        direction="row"
                        spacing={1}
                        alignItems="center"
                      >
                        <BranchDot color={colorOf(c.id)} />
                        <span>{c.name}</span>
                        {c.rank ? (
                          <Chip
                            size="small"
                            label={`#${c.rank}`}
                          />
                        ) : null}
                      </Stack>
                    }
                    subheader={`Sales ${money(total)}`}
                  />
                  <Divider />
                  <CardContent>
                    <Typography
                      variant="subtitle2"
                      gutterBottom
                    >
                      Sales mix
                    </Typography>
                    {["Glass", "Pharmacy", "Services"].map((type) => {
                      const share =
                        total > 0 ? Math.round((mix[type] / total) * 100) : 0;
                      return (
                        <Box
                          key={type}
                          mb={1}
                        >
                          <Stack
                            direction="row"
                            justifyContent="space-between"
                          >
                            <Typography variant="body2">{type}</Typography>
                            <Typography
                              variant="body2"
                              color="text.secondary"
                            >
                              {money(mix[type])} ({share}%)
                            </Typography>
                          </Stack>
                          <LinearProgress
                            variant="determinate"
                            value={share}
                            sx={{ height: 4, borderRadius: 2 }}
                          />
                        </Box>
                      );
                    })}
                    <Typography
                      variant="subtitle2"
                      mt={2}
                      gutterBottom
                    >
                      Top items
                    </Typography>
                    {c.top_items?.length ? (
                      c.top_items.map((item, i) => (
                        <Stack
                          direction="row"
                          justifyContent="space-between"
                          key={item.name}
                          spacing={2}
                          py={0.5}
                        >
                          <Typography
                            variant="body2"
                            noWrap
                            title={item.name}
                          >
                            {i + 1}. {item.name}
                          </Typography>
                          <Typography
                            variant="body2"
                            color="text.secondary"
                            sx={{ whiteSpace: "nowrap" }}
                          >
                            {numberFormat(item.quantity)} sold ·{" "}
                            {money(item.value)}
                          </Typography>
                        </Stack>
                      ))
                    ) : (
                      <Typography
                        variant="body2"
                        color="text.secondary"
                      >
                        No sales in this period.
                      </Typography>
                    )}
                  </CardContent>
                </Card>
              </Grid>
            );
          })}
        </Grid>
      </Section>
        </>
      )}
    </Page>
  );
};

export default BranchPerformance;
