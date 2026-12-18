import React, { useEffect, useMemo, useState } from "react";
import {
  Box,
  Card,
  CardContent,
  Chip,
  Divider,
  Grid,
  IconButton,
  InputAdornment,
  Tab,
  Tabs,
  Tooltip,
  Typography,
} from "@mui/material";
import {
  WarningRounded as WarningIcon,
  ErrorRounded as ErrorIcon,
  InfoRounded as InfoIcon,
  RefreshRounded as RefreshIcon,
  MedicationRounded as MedicineIcon,
  SearchRounded as SearchIcon,
} from "@mui/icons-material";
import { deepOrange, orange, red, teal } from "@mui/material/colors";

import Page, { Header as PageHeader } from "../../components/Page";
import Table from "../../components/Table";
import TextField from "../../components/TextField";
import InfoCard from "../dashboard/InfoCard";
import { useFetch, useToast } from "../../hooks";
import { formatError, numberFormat } from "../../helpers";

const EMPTY_SUMMARY = {
  out_of_stock_count: 0,
  expired_count: 0,
  expiring_soon_count: 0,
  total_alerts: 0,
  unique_items_with_alerts: 0,
};

const EMPTY_MEDICINE = { out_of_stock: [], expired: [], expiring_soon: [], summary: {} };

// Summary and medicine answers wrap their payload in "data"; the lists do not.
const unwrap = (response) => response?.data?.data;
const DAY = 1000 * 60 * 60 * 24;

const daysUntil = (date) => {
  if (!date) return null;
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const end = new Date(date);
  end.setHours(0, 0, 0, 0);
  return Math.round((end - start) / DAY);
};

const formatDate = (date) =>
  date
    ? new Date(date).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })
    : "-";

const ALERT_CHIPS = {
  out_of_stock: { label: "Out of stock", color: "error" },
  low_stock: { label: "Low stock", color: "warning" },
  expired: { label: "Expired", color: "error" },
  expiring_soon: { label: "Expiring soon", color: "warning" },
};

const stockAlert = (item) => (Number(item.balance) > 0 ? "low_stock" : "out_of_stock");

const AlertChips = ({ item }) => (
  <Box sx={{ display: "flex", gap: 0.5, flexWrap: "wrap" }}>
    {(item.alerts || []).map((alert) => {
      const key = alert === "out_of_stock" ? stockAlert(item) : alert;
      const chip = ALERT_CHIPS[key];
      return chip ? (
        <Chip key={alert} label={chip.label} color={chip.color} size="small" sx={{ fontWeight: 600 }} />
      ) : null;
    })}
  </Box>
);

const ExpiryCell = ({ item }) => {
  if (!item.expiry_date) return "-";
  const days = daysUntil(item.expiry_date);
  const note =
    days < 0 ? `${Math.abs(days)} days ago` : days === 0 ? "Today" : `in ${days} days`;
  return (
    <Box>
      <Typography variant="body2">{formatDate(item.expiry_date)}</Typography>
      <Typography variant="caption" color={days <= 0 ? "error.main" : days <= 30 ? "warning.main" : "text.secondary"}>
        {note}
      </Typography>
    </Box>
  );
};

const StockAlerts = () => {
  const addToast = useToast();
  const [activeTab, setActiveTab] = useState(0);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  const summaryFetch = useFetch("api/stock-alerts/summary", {}, true, EMPTY_SUMMARY, unwrap);
  const outOfStockFetch = useFetch("api/stock-alerts/out-of-stock", {}, true, { data: [], count: 0 });
  const expiredFetch = useFetch("api/stock-alerts/expired", {}, true, { data: [], count: 0 });
  const expiringFetch = useFetch("api/stock-alerts/expiring-soon", {}, true, { data: [], count: 0 });
  const medicineFetch = useFetch("api/stock-alerts/medicine", {}, true, EMPTY_MEDICINE, unwrap);
  const fetches = [summaryFetch, outOfStockFetch, expiredFetch, expiringFetch, medicineFetch];

  const summary = summaryFetch.data || EMPTY_SUMMARY;
  const medicine = medicineFetch.data || EMPTY_MEDICINE;

  useEffect(() => {
    document.title = `Stock Alerts - ${window.APP_NAME}`;
  }, []);

  const errors = fetches.map((f) => f.error);
  useEffect(() => {
    const error = errors.find(Boolean);
    if (error) addToast({ message: formatError(error), severity: "error" });
  }, errors);

  // One list of medicines with every alert they carry, without repeats.
  const medicineItems = useMemo(() => {
    const byId = new Map();
    ["out_of_stock", "expired", "expiring_soon"].forEach((group) => {
      (medicine[group] || []).forEach((item) => {
        if (!byId.has(item.id)) byId.set(item.id, item);
      });
    });
    return Array.from(byId.values());
  }, [medicine]);

  const tabs = [
    { label: "Low / Out of Stock", icon: <ErrorIcon fontSize="small" />, count: summary.out_of_stock_count, color: "error" },
    { label: "Expired", icon: <WarningIcon fontSize="small" />, count: summary.expired_count, color: "error" },
    { label: "Expiring Soon", icon: <InfoIcon fontSize="small" />, count: summary.expiring_soon_count, color: "warning" },
    { label: "Medicines", icon: <MedicineIcon fontSize="small" />, count: medicineItems.length, color: "info" },
  ];

  const lists = [
    { items: outOfStockFetch.data?.data, loading: outOfStockFetch.loading },
    { items: expiredFetch.data?.data, loading: expiredFetch.loading },
    { items: expiringFetch.data?.data, loading: expiringFetch.loading },
    { items: medicineItems, loading: medicineFetch.loading },
  ];
  const current = lists[activeTab];

  const filtered = useMemo(() => {
    const items = Array.isArray(current.items) ? current.items : [];
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter((item) =>
      [item.name, item.code].some((value) => String(value || "").toLowerCase().includes(q))
    );
  }, [current.items, search]);

  const pageItems = filtered.slice((page - 1) * pageSize, page * pageSize);

  useEffect(() => setPage(1), [activeTab, search]);

  const showsExpiry = activeTab !== 0;

  const columns = [
    {
      field: "index",
      headerName: "S/N",
      valueGetter: (item, index) => (page - 1) * pageSize + index + 1,
    },
    {
      field: "name",
      headerName: "Item",
      renderCell: (item) => (
        <Box>
          <Typography variant="body2" fontWeight={600}>
            {item.name}
          </Typography>
          {item.code ? (
            <Typography variant="caption" color="text.secondary">
              {item.code}
            </Typography>
          ) : null}
        </Box>
      ),
    },
    {
      field: "balance",
      headerName: "Stock",
      valueGetter: (item) => numberFormat(Math.max(0, Number(item.balance) || 0)),
    },
    {
      field: "minimum_stock",
      headerName: "Minimum",
      hideOnMobile: true,
      valueGetter: (item) => (Number(item.minimum_stock) > 0 ? numberFormat(item.minimum_stock) : "-"),
    },
    ...(showsExpiry
      ? [
          {
            field: "expiry_date",
            headerName: "Expiry",
            renderCell: (item) => <ExpiryCell item={item} />,
          },
        ]
      : []),
    {
      field: "unit_buying_price",
      headerName: "Buying Price",
      hideOnMobile: true,
      valueGetter: (item) => (Number(item.unit_buying_price) > 0 ? numberFormat(item.unit_buying_price) : "-"),
    },
    {
      field: "alerts",
      headerName: "Alerts",
      renderCell: (item) => <AlertChips item={item} />,
    },
  ];

  const cards = [
    { title: "Low / Out of Stock", count: summary.out_of_stock_count, icon: <ErrorIcon />, color: red[400], tab: 0 },
    { title: "Expired Items", count: summary.expired_count, icon: <WarningIcon />, color: deepOrange[400], tab: 1 },
    { title: "Expiring Soon", count: summary.expiring_soon_count, icon: <InfoIcon />, color: orange[400], tab: 2 },
    { title: "Medicine Alerts", count: medicineItems.length, icon: <MedicineIcon />, color: teal[500], tab: 3 },
  ];

  return (
    <Page breadcrumbs={[{ title: "Home" }, { title: "Stock Management" }, { title: "Stock Alerts" }]}>
      <Card>
        <PageHeader
          title="Stock Alerts"
          subtitle={`${numberFormat(summary.unique_items_with_alerts || 0)} items need attention`}
          trailing={
            <Tooltip title="Refresh">
              <IconButton
                aria-label="Refresh alerts"
                onClick={() => fetches.forEach((f) => f.handleFetch())}
              >
                <RefreshIcon />
              </IconButton>
            </Tooltip>
          }
        />
        <Divider />
        <CardContent>
          <Grid container spacing={{ xs: 2, md: 3 }} sx={{ mb: 3 }}>
            {cards.map((card) => (
              <Grid key={card.title} size={{ xs: 12, sm: 6, md: 3 }}>
                <InfoCard
                  title={card.title}
                  count={numberFormat(card.count || 0)}
                  icon={card.icon}
                  color={card.color}
                  onClick={() => setActiveTab(card.tab)}
                />
              </Grid>
            ))}
          </Grid>

          <Grid container spacing={2} alignItems="flex-end" sx={{ mb: 2 }}>
            <Grid size={{ xs: 12, md: "grow" }}>
              <Tabs
                value={activeTab}
                onChange={(e, value) => setActiveTab(value)}
                variant="scrollable"
                scrollButtons="auto"
              >
                {tabs.map((tab) => (
                  <Tab
                    key={tab.label}
                    iconPosition="start"
                    icon={tab.icon}
                    sx={{ minHeight: 48 }}
                    label={
                      <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                        {tab.label}
                        <Chip
                          label={numberFormat(tab.count || 0)}
                          size="small"
                          color={tab.count > 0 ? tab.color : "default"}
                          sx={{ height: 20, fontSize: "0.7rem", fontWeight: 700 }}
                        />
                      </Box>
                    }
                  />
                ))}
              </Tabs>
            </Grid>
            <Grid size={{ xs: 12, md: 4 }}>
              <TextField
                fullWidth
                label="Search"
                placeholder="Item name or code"
                value={search}
                onChange={(value) => setSearch(value)}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <SearchIcon fontSize="small" />
                    </InputAdornment>
                  ),
                }}
              />
            </Grid>
          </Grid>

          <Table
            loading={current.loading}
            columns={columns}
            items={pageItems}
            itemCount={filtered.length}
            page={page}
            pageSize={pageSize}
            onPageChange={(value) => setPage(value)}
            onPageSizeChange={(value) => {
              setPageSize(value);
              setPage(1);
            }}
            noItemsOverlayMessage={search ? "No items match the search" : "No items in this list"}
          />
        </CardContent>
      </Card>
    </Page>
  );
};

export default StockAlerts;
