import React from "react";
import {
  Box,
  Button,
  Card,
  CardContent,
  CardHeader,
  Divider,
  Grid,
  LinearProgress,
  Stack,
  Typography,
} from "@mui/material";
import { useTheme } from "@mui/material/styles";
import {
  amber,
  blue,
  blueGrey,
  cyan,
  deepOrange,
  green,
  indigo,
  lightBlue,
  orange,
  purple,
  red,
  teal,
} from "@mui/material/colors";
import {
  AccountBalanceWalletRounded as NetProfitIcon,
  AttachMoneyRounded as RevenueIcon,
  EmojiEventsRounded as TrophyIcon,
  GroupAddRounded as NewPatientsIcon,
  GroupRounded as PatientsIcon,
  BadgeRounded as StaffIcon,
  WarningAmberRounded as LowStockIcon,
  Inventory2Rounded as ItemsIcon,
  MedicalServicesRounded as ConsultationIcon,
  MoneyOffRounded as ExpensesIcon,
  ShoppingCartRounded as StockIcon,
  PendingActionsRounded as PendingIcon,
  PersonRounded as PerPatientIcon,
  RepeatRounded as ReturningIcon,
  ShowChartRounded as TrendIcon,
  StorefrontRounded as BranchIcon,
  SwapVertRounded as MoneyFlowIcon,
  VisibilityRounded as GlassIcon,
} from "@mui/icons-material";

import ChartWrapper from "../../../components/ChartWrapper";
import Table from "../../../components/Table";
import InfoCard from "../../dashboard/InfoCard";
import { numberFormat } from "../../../helpers";
import { openClinic } from "../../../helpers/activeClinic";
import { money, percent, changeText, Section, TwoLines } from "./common";

/** The previous period is drawn in a neutral grey, dashed, so it never looks like another branch. */
const PREVIOUS = { light: "#8c8c8c", dark: "#9c9c9c" };

/** One branch in depth: how it did, where it stands, where its money comes from and goes. */
const BranchDetail = ({ clinic, branch, rankedCount, scoreParts, color, periodText, pointsFields = [] }) => {
  const theme = useTheme();
  const mode = theme.palette.mode === "dark" ? "dark" : "light";
  const f = clinic.figures;
  const ch = clinic.change || {};

  const textSecondary = theme.palette.text.secondary;
  const base = {
    chart: { fontFamily: theme.typography.fontFamily, background: "transparent", toolbar: { show: false }, zoom: { enabled: false } },
    theme: { mode },
    grid: { borderColor: theme.palette.divider, strokeDashArray: 3, xaxis: { lines: { show: false } } },
    dataLabels: { enabled: false },
    legend: { labels: { colors: textSecondary }, markers: { width: 10, height: 10, radius: 10 }, position: "top", horizontalAlign: "left" },
  };

  const labels = (branch.labels || []).map((label) => {
    const d = new Date(label.length === 7 ? `${label}-01` : label);
    return branch.interval === "month"
      ? d.toLocaleDateString(undefined, { month: "short", year: "2-digit" })
      : d.toLocaleDateString(undefined, { day: "2-digit", month: "short" });
  });

  const comparison = (current, previous, format) => ({
    options: {
      ...base,
      colors: [color, PREVIOUS[mode]],
      stroke: { width: 2, curve: "straight", dashArray: [0, 5] },
      markers: { size: 0, hover: { size: 5 } },
      xaxis: {
        categories: labels,
        labels: { style: { colors: textSecondary }, rotate: 0, hideOverlappingLabels: true },
        tickAmount: Math.min(labels.length, 10),
        axisBorder: { show: false },
        axisTicks: { show: false },
        tooltip: { enabled: false },
      },
      yaxis: { labels: { style: { colors: textSecondary }, formatter: (v) => format(v) } },
      tooltip: { theme: mode, shared: true, intersect: false, y: { formatter: (v) => format(v) } },
    },
    series: [
      { name: "This period", data: current || [] },
      { name: "Previous period", data: previous || [] },
    ],
  });

  const breakdown = (values, barColor) => {
    const entries = Object.entries(values || {});
    return {
      entries,
      options: {
        ...base,
        colors: [barColor],
        plotOptions: { bar: { horizontal: true, borderRadius: 4, borderRadiusApplication: "end", barHeight: "60%" } },
        stroke: { show: true, width: 2, colors: [theme.palette.background.paper] },
        legend: { show: false },
        xaxis: { categories: entries.map(([name]) => name), labels: { style: { colors: textSecondary }, formatter: (v) => money(v) } },
        yaxis: { labels: { style: { colors: textSecondary }, maxWidth: 200 } },
        tooltip: { theme: mode, y: { formatter: (v) => money(v), title: { formatter: () => "" } } },
      },
      series: [{ name: "Amount", data: entries.map(([, value]) => Math.round(value)) }],
    };
  };

  // [title, value, change, icon, colour, field, note]: the field tells whether the change is in points;
  // a card without a change shows its note instead.
  const cards = [
    ["Revenue", money(f.revenue), ch.revenue, <RevenueIcon />, cyan[500]],
    ["Expenses", money(f.expenses), ch.expenses, <ExpensesIcon />, red[500]],
    ["Stock Purchases", money(f.stock_purchases), ch.stock_purchases, <StockIcon />, purple[400]],
    ["Net Profit", money(f.net), ch.net, <NetProfitIcon />, f.net >= 0 ? teal[500] : orange[500]],
    ["Patients Seen", numberFormat(f.patients_seen), ch.patients_seen, <PatientsIcon />, blue[500]],
    ["New Patients", numberFormat(f.new_patients), ch.new_patients, <NewPatientsIcon />, indigo[400]],
    ["Returning Patients", numberFormat(f.returning_patients), ch.returning_patients, <ReturningIcon />, purple[400]],
    ["Consultations", numberFormat(f.consultations), ch.consultations, <ConsultationIcon />, lightBlue[600]],
    ["Glass Conversion", percent(f.glass_conversion), ch.glass_conversion, <GlassIcon />, orange[500], "glass_conversion"],
    ["Revenue / Patient", money(f.revenue_per_patient), ch.revenue_per_patient, <PerPatientIcon />, green[500]],
    ["Pending Bills", money(f.pending_bills), undefined, <PendingIcon />, deepOrange[400], null, "in this period"],
    ["Staff", numberFormat(f.employees), undefined, <StaffIcon />, blueGrey[500], null, "active now"],
    ["Low Stock Items", numberFormat(f.low_stock_items), undefined, <LowStockIcon />, amber[700], null, "need reorder"],
  ];

  const standing = clinic.rank
    ? `Rank #${clinic.rank} of ${rankedCount} branches · Score ${clinic.score} / 100`
    : "Not ranked: no activity in this period";

  const channels = breakdown(branch.collections_by_channel, color);
  const expenses = breakdown(branch.expenses_by_category, red[mode === "dark" ? 300 : 400]);
  const mix = clinic.sales_by_type || {};
  const mixTotal = Object.values(mix).reduce((a, b) => a + b, 0);

  return (
    <>
      <Section
        icon={<BranchIcon />}
        title={clinic.name}
        subtitle={`${standing}. ${periodText}`}
      >
        <Grid container spacing={3}>
          {cards.map(([title, value, change, icon, cardColor, field, note]) => (
            <Grid size={{ xs: 12, sm: 6, md: 4, lg: 3 }} key={title}>
              <InfoCard
                title={title}
                count={<TwoLines value={value} branch={change === undefined ? note : changeText(change, pointsFields.includes(field))} />}
                icon={icon}
                color={cardColor}
              />
            </Grid>
          ))}
        </Grid>
        <Stack direction="row" justifyContent="flex-end" mt={2}>
          <Button variant="outlined" onClick={() => openClinic(clinic.id)}>
            Open {clinic.name}
          </Button>
        </Stack>
      </Section>

      <Section
        icon={<TrophyIcon />}
        title="Score Breakdown"
        subtitle="Each part compares this branch with the best branch of the period (100 = best)."
      >
        {clinic.rank ? (
          <Grid container spacing={3}>
            {Object.entries(scoreParts).map(([key, label]) => {
              const points = clinic.score_parts?.[key];
              return (
                <Grid size={{ xs: 12, sm: 6, md: 2.4 }} key={key}>
                  <Stack direction="row" justifyContent="space-between">
                    <Typography variant="body2">{label}</Typography>
                    <Typography variant="body2" fontWeight={700}>
                      {points ?? "-"}
                    </Typography>
                  </Stack>
                  <LinearProgress variant="determinate" value={points ?? 0} sx={{ height: 6, borderRadius: 3, mt: 0.5 }} />
                </Grid>
              );
            })}
          </Grid>
        ) : (
          <Typography color="text.secondary">This branch has no activity in the period, so it is not scored.</Typography>
        )}
      </Section>

      <Section icon={<TrendIcon />} title="Trends" subtitle="This period against the previous period of the same length (dashed).">
        <Grid container spacing={3}>
          {[
            ["Revenue", branch.revenue, branch.previous_revenue, money, branch.interval === "month" ? "Money collected per month" : "Money collected per day"],
            ["Patient Visits", branch.visits, branch.previous_visits, numberFormat, branch.interval === "month" ? "Check-ins per month" : "Check-ins per day"],
          ].map(([title, current, previous, format, subheader]) => {
            const chart = comparison(current, previous, format);
            return (
              <Grid size={{ xs: 12, md: 6 }} key={title}>
                <Card variant="outlined">
                  <CardHeader title={title} subheader={subheader} />
                  <Divider />
                  <CardContent>
                    <ChartWrapper type="line" height={280} options={chart.options} series={chart.series} />
                  </CardContent>
                </Card>
              </Grid>
            );
          })}
        </Grid>
      </Section>

      <Section icon={<MoneyFlowIcon />} title="Money In & Out">
        <Grid container spacing={3}>
          {[
            ["Collections by Payment Channel", channels, "No money collected in this period."],
            ["Expenses by Category", expenses, "No expenses paid in this period."],
          ].map(([title, chart, empty]) => (
            <Grid size={{ xs: 12, md: 6 }} key={title}>
              <Card variant="outlined" sx={{ height: "100%" }}>
                <CardHeader title={title} subheader={`Total ${money(chart.entries.reduce((a, [, v]) => a + v, 0))}`} />
                <Divider />
                <CardContent>
                  {chart.entries.length ? (
                    <ChartWrapper
                      type="bar"
                      height={Math.max(160, chart.entries.length * 44)}
                      options={chart.options}
                      series={chart.series}
                    />
                  ) : (
                    <Typography color="text.secondary">{empty}</Typography>
                  )}
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>
      </Section>

      <Section icon={<ItemsIcon />} title="Sales" subtitle={`Items paid or billed in the period: ${money(mixTotal)}`}>
        <Grid container spacing={3}>
          <Grid size={{ xs: 12, md: 4 }}>
            <Card variant="outlined" sx={{ height: "100%" }}>
              <CardHeader title="Sales Mix" />
              <Divider />
              <CardContent>
                {["Glass", "Pharmacy", "Services"].map((type) => {
                  const share = mixTotal > 0 ? Math.round((mix[type] / mixTotal) * 100) : 0;
                  return (
                    <Box key={type} mb={2}>
                      <Stack direction="row" justifyContent="space-between">
                        <Typography variant="body2">{type}</Typography>
                        <Typography variant="body2" color="text.secondary">
                          {money(mix[type])} ({share}%)
                        </Typography>
                      </Stack>
                      <LinearProgress variant="determinate" value={share} sx={{ height: 6, borderRadius: 3, mt: 0.5 }} />
                    </Box>
                  );
                })}
              </CardContent>
            </Card>
          </Grid>
          <Grid size={{ xs: 12, md: 8 }}>
            <Card variant="outlined" sx={{ height: "100%" }}>
              <CardHeader title="Top 10 Items" />
              <Divider />
              <CardContent>
                <Table
                  columns={[
                    { field: "rank", headerName: "#", valueGetter: (_, i) => i + 1 },
                    { field: "name", headerName: "Item" },
                    { field: "quantity", headerName: "Quantity", valueGetter: (item) => numberFormat(item.quantity) },
                    { field: "value", headerName: "Sales", valueGetter: (item) => money(item.value) },
                    {
                      field: "share",
                      headerName: "Share of Sales",
                      valueGetter: (item) => (mixTotal > 0 ? `${Math.round((item.value / mixTotal) * 100)}%` : "-"),
                    },
                  ]}
                  items={branch.top_items || []}
                  itemCount={(branch.top_items || []).length}
                  page={1}
                  pageSize={25}
                  onPageChange={() => {}}
                  onPageSizeChange={() => {}}
                />
              </CardContent>
            </Card>
          </Grid>
        </Grid>
      </Section>
    </>
  );
};

export default BranchDetail;
