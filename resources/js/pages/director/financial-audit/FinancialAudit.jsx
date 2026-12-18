import React, { useEffect, useMemo, useState } from "react";
import {
  Button,
  Card,
  CardContent,
  Chip,
  Divider,
  FormControlLabel,
  Grid,
  Stack,
  Switch,
  Typography,
} from "@mui/material";
import {
  CheckRounded as CheckIcon,
  DeleteSweepRounded as DeletedIcon,
  DiscountRounded as DiscountIcon,
  EditRounded as ChangedIcon,
  CreditScoreRounded as CreditIcon,
  MoneyOffRounded as WriteOffIcon,
  InventoryRounded as StocktakeIcon,
} from "@mui/icons-material";
import { blue, deepOrange, orange, purple, red, teal } from "@mui/material/colors";

import InfoCard from "../../dashboard/InfoCard";
import Page, { Header as PageHeader } from "../../../components/Page";
import Table from "../../../components/Table";
import DatePicker from "../../../components/DatePicker";
import Select from "../../../components/Select";

import { useFetch, usePost, useToast } from "../../../hooks";
import { formatDateForDb, formatError, numberFormat } from "../../../helpers";

const EVENT_STYLE = {
  large_discount: { icon: <DiscountIcon />, color: orange[600] },
  write_off: { icon: <WriteOffIcon />, color: red[500] },
  credit_approved: { icon: <CreditIcon />, color: purple[400] },
  deleted: { icon: <DeletedIcon />, color: deepOrange[500] },
  updated: { icon: <ChangedIcon />, color: blue[500] },
  stocktake_applied: { icon: <StocktakeIcon />, color: teal[500] },
};

const RECORD_NAMES = {
  PatientItemPayment: "Payment",
  PatientItemBill: "Bill",
  PatientItemBillPayment: "Bill payment",
  PatientPaymentCacheItem: "Patient item",
  Item: "Item",
  Medicine: "Medicine",
  ItemPrice: "Item price",
  Expense: "Expense",
  ExpensePayment: "Expense payment",
  PaymentChannel: "Payment channel",
  PaymentMode: "Payment mode",
  Stocktake: "Stocktake",
};

const FIELD_NAMES = {
  unit_price: "price",
  selling_price: "selling price",
  unit_buying_price: "buying price",
  total_amount: "amount",
  new_balance: "new balance",
  channel_id: "channel",
  payment_mode_id: "payment mode",
  category_id: "category",
  expense_date: "date",
  item_id: "item",
  bill_id: "bill",
  expense_id: "expense",
};

const showValue = (value) =>
  typeof value === "number" || (value !== null && value !== "" && !isNaN(value))
    ? numberFormat(Number(value))
    : value ?? "-";

// One readable line for what happened.
const describe = (log) => {
  const now = log.new_values || {};
  const before = log.old_values || {};

  switch (log.event) {
    case "large_discount":
      return `Discount ${numberFormat(now.discount)} on ${numberFormat(now.amount)} (${now.percent}%, limit ${now.limit_percent}%)`;
    case "write_off":
      return `Cleared with ${numberFormat(now.written_off)} unpaid (paid ${numberFormat(now.paid)} of ${numberFormat(
        (now.amount || 0) - (now.discount || 0)
      )})`;
    case "credit_approved":
      return `Credit ${numberFormat(now.amount)}${now.items ? `: ${now.items}` : ""}`;
    case "stocktake_applied":
      return `${now.items_changed} item(s) changed: ${(now.changes || [])
        .slice(0, 3)
        .map((c) => `${c.item} ${showValue(c.from)} → ${showValue(c.to)}`)
        .join(", ")}${(now.changes || []).length > 3 ? " …" : ""}`;
    case "deleted": {
      const amount = before.amount ?? before.total_amount;
      return `Deleted${amount !== undefined ? ` (amount ${numberFormat(amount)})` : ""}${
        before.name ? `: ${before.name}` : ""
      }`;
    }
    default:
      return Object.keys(now)
        .map((key) => `${FIELD_NAMES[key] || key.replace(/_/g, " ")}: ${showValue(before[key])} → ${showValue(now[key])}`)
        .join(", ");
  }
};

const STATUS_OPTIONS = [
  { id: "unreviewed", name: "Not reviewed" },
  { id: "reviewed", name: "Reviewed" },
  { id: "all", name: "All" },
];

const FinancialAudit = () => {
  const addToast = useToast();

  const [params, setParams] = useState({
    start_date: new Date(new Date().setDate(new Date().getDate() - 30)),
    end_date: new Date(),
    event: null,
    status: "unreviewed",
    all_clinics: false,
    page: 1,
    per_page: 25,
  });
  const [checked, setChecked] = useState([]);

  const query = useMemo(
    () => ({
      start_date: params.start_date ? formatDateForDb(params.start_date) : undefined,
      end_date: params.end_date ? formatDateForDb(params.end_date) : undefined,
      event: params.event || undefined,
      status: params.status,
      all_clinics: params.all_clinics ? "Yes" : "No",
      page: params.page,
      per_page: params.per_page,
    }),
    [params]
  );

  const { data, loading, error, handleFetch } = useFetch(
    "api/director/financial-audit",
    query,
    true,
    { logs: { data: [], total: 0 }, summary: [], events: {} },
    (response) => response.data.data
  );

  const {
    data: reviewed,
    loading: reviewing,
    error: reviewError,
    handlePost,
  } = usePost("api/director/financial-audit/review");

  useEffect(() => {
    document.title = `Review List - ${window.APP_NAME}`;
  }, []);

  useEffect(() => {
    if (error || reviewError) {
      addToast({ message: formatError(error || reviewError), severity: "error" });
    }
  }, [error, reviewError]);

  useEffect(() => {
    if (reviewed) {
      addToast({ message: reviewed.message, severity: "success" });
      setChecked([]);
      handleFetch();
    }
  }, [reviewed]);

  const update = (changes) => {
    setChecked([]);
    setParams({ ...params, page: 1, ...changes });
  };

  const markReviewed = (logs) =>
    handlePost(null, {
      ids: logs.map((log) => log.id),
      all_clinics: params.all_clinics ? "Yes" : "No",
    });

  const logs = data.logs.data || [];
  const eventOptions = Object.entries(data.events || {}).map(([id, name]) => ({ id, name }));

  return (
    <Page
      breadcrumbs={[
        { title: "Home" },
        { title: "Director" },
        { title: "Review List" },
      ]}
    >
      <Card>
        <PageHeader
          title="Review List"
          subtitle="Unusual money, price and stock actions. Staff keep working; check them here and mark them reviewed."
          trailing={
            params.status !== "reviewed" ? (
              <Button
                variant="contained"
                startIcon={<CheckIcon />}
                disabled={reviewing || !checked.length}
                onClick={() => markReviewed(checked)}
              >
                Mark Reviewed{checked.length ? ` (${checked.length})` : ""}
              </Button>
            ) : null
          }
        />
        <Divider />
        <CardContent>
          <Grid
            container
            spacing={2}
            mb={2}
            alignItems="flex-end"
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
                  onChange={(value) => update({ [field]: !isNaN(value) ? value : null })}
                />
              </Grid>
            ))}
            <Grid size={{ xs: 12, sm: 6, md: 2.5 }}>
              <Select
                fullWidth
                clearable
                label="Type"
                placeholder="All types"
                options={eventOptions}
                optionsLabel="name"
                optionsValue="id"
                value={params.event}
                onChange={(value) => update({ event: value || null })}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 2.5 }}>
              <Select
                fullWidth
                label="Status"
                options={STATUS_OPTIONS}
                optionsLabel="name"
                optionsValue="id"
                value={params.status}
                onChange={(value) => update({ status: value || "unreviewed" })}
              />
            </Grid>
            <Grid size={{ xs: 12, md: 2 }}>
              <FormControlLabel
                control={
                  <Switch
                    checked={params.all_clinics}
                    onChange={(event) => update({ all_clinics: event.target.checked })}
                  />
                }
                label="All branches"
              />
            </Grid>
          </Grid>

          <Grid
            container
            spacing={3}
            mb={3}
          >
            {data.summary.length ? (
              data.summary.map((row) => (
                <Grid
                  size={{ xs: 12, sm: 6, md: 4, lg: 2 }}
                  key={row.event}
                >
                  <InfoCard
                    title={`${row.label} (${row.count})`}
                    count={numberFormat(row.amount || 0)}
                    icon={(EVENT_STYLE[row.event] || EVENT_STYLE.updated).icon}
                    color={(EVENT_STYLE[row.event] || EVENT_STYLE.updated).color}
                    onClick={() => update({ event: params.event === row.event ? null : row.event })}
                  />
                </Grid>
              ))
            ) : !loading ? (
              <Grid size={12}>
                <Typography color="text.secondary">
                  Nothing to review for these dates.
                </Typography>
              </Grid>
            ) : null}
          </Grid>

          <Table
            loading={loading}
            checkboxSelection={params.status !== "reviewed"}
            checked={checked}
            setChecked={setChecked}
            columns={[
              { field: "created_at", headerName: "Date" },
              {
                field: "clinic",
                headerName: "Branch",
                show: params.all_clinics,
                valueGetter: (log) => log.clinic?.name || "-",
              },
              {
                field: "user",
                headerName: "By",
                valueGetter: (log) => log.user?.full_name || log.user?.username || "-",
              },
              {
                field: "event",
                headerName: "Type",
                renderCell: (log) => (
                  <Chip
                    size="small"
                    label={log.event_label}
                    sx={{
                      bgcolor: (EVENT_STYLE[log.event] || EVENT_STYLE.updated).color,
                      color: "#fff",
                      fontWeight: 500,
                    }}
                  />
                ),
              },
              {
                field: "auditable_type",
                headerName: "Record",
                valueGetter: (log) =>
                  `${RECORD_NAMES[log.auditable_type] || log.auditable_type}${log.auditable_id ? ` #${log.auditable_id}` : ""}`,
              },
              {
                field: "details",
                headerName: "What happened",
                renderCell: (log) => (
                  <Typography
                    variant="body2"
                    sx={{ maxWidth: 380, whiteSpace: "normal" }}
                  >
                    {describe(log)}
                  </Typography>
                ),
              },
              {
                field: "reason",
                headerName: "Reason",
                renderCell: (log) =>
                  log.reason ? (
                    <Typography
                      variant="body2"
                      sx={{ maxWidth: 260, whiteSpace: "normal" }}
                    >
                      {log.reason}
                    </Typography>
                  ) : (
                    <Typography
                      variant="body2"
                      color="text.secondary"
                    >
                      -
                    </Typography>
                  ),
              },
              {
                field: "reviewed_at",
                headerName: "Reviewed",
                renderCell: (log) =>
                  log.reviewed_at ? (
                    <Typography variant="body2">
                      {log.reviewed_at}
                      <br />
                      <small>{log.reviewer?.full_name}</small>
                    </Typography>
                  ) : (
                    <Button
                      size="small"
                      variant="outlined"
                      disabled={reviewing}
                      onClick={() => markReviewed([log])}
                    >
                      Mark Reviewed
                    </Button>
                  ),
              },
            ]}
            items={logs}
            itemCount={data.logs.total || 0}
            page={params.page}
            pageSize={params.per_page}
            onPageChange={(page) => setParams({ ...params, page })}
            onPageSizeChange={(per_page) => setParams({ ...params, per_page, page: 1 })}
          />
        </CardContent>
      </Card>
    </Page>
  );
};

export default FinancialAudit;
