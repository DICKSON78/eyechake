import React, { useEffect, useState } from "react";
import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Divider,
  Grid,
  IconButton,
  InputAdornment,
  Tooltip,
  Typography,
} from "@mui/material";
import {
  RefreshRounded as RefreshIcon,
  SearchRounded as SearchIcon,
  FilterAltOffRounded as ClearIcon,
} from "@mui/icons-material";

import Page, { Header as PageHeader } from "../../../components/Page";
import Table from "../../../components/Table";
import Select from "../../../components/Select";
import TextField from "../../../components/TextField";
import { useFetch, useToast } from "../../../hooks";
import { formatError, numberFormat, safeExtractArray, safeExtractPaginatedData } from "../../../helpers";

const EMPTY_FILTERS = {
  page: 1,
  per_page: 25,
  lens_type: undefined,
  stock: undefined,
  sph: undefined,
  cyl: undefined,
  q: undefined,
};

const STOCK_OPTIONS = [
  { label: "All", value: "" },
  { label: "In stock", value: "in_stock" },
  { label: "Running low", value: "low" },
  { label: "Out of stock", value: "out" },
];

// Balance with its state: finished, running low (at or below the minimum) or in stock.
const StockBalance = ({ item }) => {
  const balance = Number(item.balance || 0);
  const minimum = Number(item.minimum_stock || 0);
  const [color, label] =
    balance <= 0
      ? ["error", "Out of stock"]
      : minimum > 0 && balance <= minimum
      ? ["warning", `${numberFormat(balance)} · Low`]
      : ["success", numberFormat(balance)];

  return (
    <Chip
      size="small"
      color={color}
      variant={balance <= 0 ? "filled" : "outlined"}
      label={label}
      sx={{ fontWeight: 600, minWidth: 64 }}
    />
  );
};

// Also the Stock Management "Lens List": same table, its own title, stock items only.
const LensStock = ({ section = "Optician Center", title = "Lens Stock", stockItemsOnly = false }) => {
  const addToast = useToast();

  const [params, setParams] = useState(EMPTY_FILTERS);
  // What is typed in the search boxes; the list is asked for once typing pauses.
  const [typed, setTyped] = useState({ q: "", sph: "", cyl: "" });

  const { data: lensTypes } = useFetch(
    "api/lens-types",
    { status: "Active", per_page: 500 },
    true,
    [],
    (response) => safeExtractArray(response, "data.data", [])
  );

  const { data, loading, error, handleFetch } = useFetch(
    "api/lens-stock",
    stockItemsOnly ? { ...params, stock_items_only: "Yes" } : params,
    true,
    { data: [], total: 0, page: 1 },
    (response) => safeExtractPaginatedData(response, "data.data")
  );

  useEffect(() => {
    document.title = `${title} - ${window.APP_NAME}`;
  }, []);

  useEffect(() => {
    if (error) {
      addToast({ message: formatError(error), severity: "error" });
    }
  }, [error]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setParams((current) => {
        const next = {
          ...current,
          q: typed.q.trim() || undefined,
          sph: typed.sph.trim() || undefined,
          cyl: typed.cyl.trim() || undefined,
        };
        const changed = next.q !== current.q || next.sph !== current.sph || next.cyl !== current.cyl;
        return changed ? { ...next, page: 1 } : current;
      });
    }, 400);
    return () => clearTimeout(timer);
  }, [typed]);

  const handleClear = () => {
    setTyped({ q: "", sph: "", cyl: "" });
    setParams(EMPTY_FILTERS);
  };

  const lensTypeOptions = [
    { label: "All lens types", value: "" },
    ...(Array.isArray(lensTypes) ? lensTypes : []).map((lt) => ({ label: lt.name, value: lt.name })),
  ];

  const isSingleVision = params.lens_type === "Single Vision" || params.lens_type === "SV";
  const hasFilters = !!(params.lens_type || params.stock || typed.q || typed.sph || typed.cyl);

  return (
    <Page
      breadcrumbs={[
        { title: "Home" },
        { title: section },
        { title },
      ]}
    >
      <Card>
        <PageHeader
          title={title}
          subtitle={`${numberFormat(data.total || 0)} lenses${hasFilters ? " match the filters" : ""}`}
          trailing={
            <Tooltip title="Refresh list">
              <IconButton onClick={handleFetch} disabled={loading}>
                <RefreshIcon />
              </IconButton>
            </Tooltip>
          }
        />
        <Divider />
        <CardContent>
          <Grid container spacing={2} alignItems="flex-end" sx={{ mb: 2 }}>
            <Grid size={{ xs: 12, sm: 6, md: 2.5 }}>
              <Select
                fullWidth
                label="Lens Type"
                placeholder="All lens types"
                value={params.lens_type || ""}
                onChange={(value) => setParams({ ...params, lens_type: value || undefined, page: 1 })}
                options={lensTypeOptions}
                optionsLabel="label"
                optionsValue="value"
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 2 }}>
              <Select
                fullWidth
                label="Stock"
                placeholder="All"
                value={params.stock || ""}
                onChange={(value) => setParams({ ...params, stock: value || undefined, page: 1 })}
                options={STOCK_OPTIONS}
                optionsLabel="label"
                optionsValue="value"
              />
            </Grid>
            {isSingleVision ? (
              <React.Fragment>
                <Grid size={{ xs: 6, md: 1.5 }}>
                  <TextField
                    fullWidth
                    label="Sphere"
                    placeholder="-2.00"
                    value={typed.sph}
                    onChange={(value) => setTyped({ ...typed, sph: value })}
                  />
                </Grid>
                <Grid size={{ xs: 6, md: 1.5 }}>
                  <TextField
                    fullWidth
                    label="Cylinder"
                    placeholder="-0.50"
                    value={typed.cyl}
                    onChange={(value) => setTyped({ ...typed, cyl: value })}
                  />
                </Grid>
              </React.Fragment>
            ) : null}
            <Grid size={{ xs: 12, sm: 8, md: "grow" }}>
              <TextField
                fullWidth
                label="Search"
                placeholder="Lens name or code"
                value={typed.q}
                onChange={(value) => setTyped({ ...typed, q: value })}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <SearchIcon fontSize="small" />
                    </InputAdornment>
                  ),
                }}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 4, md: "auto" }}>
              <Button
                fullWidth
                variant="outlined"
                startIcon={<ClearIcon />}
                onClick={handleClear}
                disabled={!hasFilters}
                sx={{ height: 40 }}
              >
                Clear
              </Button>
            </Grid>
          </Grid>

          <Table
            loading={loading}
            columns={[
              {
                field: "index",
                headerName: "S/N",
                valueGetter: (item, index) => params.per_page * (params.page - 1) + index + 1,
              },
              {
                field: "name",
                headerName: "Lens",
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
                field: "lens_type",
                headerName: "Lens Type",
                renderCell: (item) =>
                  item.lens_type?.name ? (
                    <Chip label={item.lens_type.name} size="small" variant="outlined" />
                  ) : (
                    "-"
                  ),
              },
              {
                field: "balance",
                headerName: "Stock",
                renderCell: (item) => <StockBalance item={item} />,
              },
              {
                field: "minimum_stock",
                headerName: "Minimum",
                hideOnMobile: true,
                valueGetter: (item) => (Number(item.minimum_stock) > 0 ? numberFormat(item.minimum_stock) : "-"),
              },
              {
                field: "unit_buying_price",
                headerName: "Buying Price",
                hideOnMobile: true,
                valueGetter: (item) => (item.unit_buying_price ? numberFormat(item.unit_buying_price) : "-"),
              },
              {
                field: "unit_of_measure",
                headerName: "Unit",
                hideOnMobile: true,
                valueGetter: (item) => item.unit_of_measure?.name || "-",
              },
            ]}
            items={Array.isArray(data?.data) ? data.data : []}
            itemCount={data?.total ?? 0}
            page={params.page}
            pageSize={params.per_page}
            onPageChange={(page) => setParams({ ...params, page })}
            onPageSizeChange={(value) => setParams({ ...params, per_page: value, page: 1 })}
          />
        </CardContent>
      </Card>
    </Page>
  );
};

export default LensStock;
