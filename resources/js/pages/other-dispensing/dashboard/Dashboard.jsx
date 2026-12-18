import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Box,
  Card,
  CardContent,
  CardHeader,
  Grid,
  Typography,
  CircularProgress,
  Button,
  Stack,
} from "@mui/material";
import {
  InventoryRounded as DispensingIcon,
  AssignmentRounded as RequestsIcon,
  LibraryBooksRounded as ReportsIcon,
  InventoryRounded as StockIcon,
  InventoryRounded as InventoryIcon,
  TrendingUpRounded as DispensedIcon,
  CheckCircleRounded as CompletedIcon,
  ScheduleRounded as PendingIcon,
} from "@mui/icons-material";

import Page from "../../../components/Page";
import InfoCard from "../../dashboard/InfoCard";
import { blue, green, orange, pink } from "@mui/material/colors";
import { useFetch, useToast } from "../../../hooks";
import { formatError, numberFormat, getWeekStartDate, getWeekEndDate } from "../../../helpers";

const Dashboard = () => {
  const navigate = useNavigate();
  const addToast = useToast();

  // Set up date parameters for daily filtering (default to today)
  const [dateParams, setDateParams] = useState({
    start_date: new Date().toISOString().split('T')[0],
    end_date: new Date().toISOString().split('T')[0],
  });

  const { data, loading, error } = useFetch(
    "api/other-dispensing/dashboard",
    dateParams,
    true,
    {
      summary: {
        total_dispensed: 0,
        pending_requests: 0,
        completed_today: 0,
        items_dispensed: 0,
      },
      statistics: {
        top_dispensed_items: [],
        dispensing_trend: [],
      },
    },
    (response) => response.data.data
  );

  useEffect(() => {
    document.title = `Other Dispensing Dashboard - ${window.APP_NAME}`;
  }, []);

  useEffect(() => {
    if (error) {
      addToast({ message: formatError(error), severity: "error" });
    }
  }, [error, addToast]);

  if (loading) {
    return (
      <Page title="Other Dispensing Dashboard">
        <Box sx={{ display: "flex", justifyContent: "center", alignItems: "center", height: "50vh" }}>
          <CircularProgress />
        </Box>
      </Page>
    );
  }

  return (
    <Page
      title="Other Dispensing Dashboard"
      breadcrumbs={[
        { title: "Home" },
        { title: "Other Dispensing" },
        { title: "Other Dispensing Dashboard" },
      ]}
    >
      <CardHeader
        title="Other Dispensing Dashboard"
        titleTypographyProps={{
          variant: "h4",
          fontWeight: 700,
        }}
        sx={{
          p: 0,
          mb: 2,
        }}
      />
      {loading && <div>Loading...</div>}
      {!loading && data ? (
        <React.Fragment>
          {/* Same section cards and InfoCards as the main dashboard. */}
          <Card sx={{ mb: 4, boxShadow: "0 2px 12px rgba(0,0,0,0.08)", borderRadius: 2 }}>
            <CardContent>
              <Typography variant="h6" sx={{ fontWeight: 600, mb: 3, display: "flex", alignItems: "center", gap: 1 }}>
                <DispensingIcon /> Dispensing Statistics
              </Typography>
              <Grid container spacing={3}>
                {[
                  ["Total Dispensed", data.summary.total_dispensed, <DispensedIcon />, green[500], "/other-dispensing/reports/items-dispensed"],
                  ["Pending Requests", data.summary.pending_requests, <PendingIcon />, orange[500], "/other-dispensing/dispensing-requests"],
                  ["Completed Today", data.summary.completed_today, <CompletedIcon />, blue[500], "/other-dispensing/reports/items-dispensed"],
                  ["Items Dispensed", data.summary.items_dispensed, <ReportsIcon />, pink[500], "/other-dispensing/reports/items-dispensed"],
                ].map(([title, value, icon, color, path]) => (
                  <Grid size={{ xs: 12, sm: 6, md: 3 }} key={title}>
                    <InfoCard title={title} count={numberFormat(value || 0)} icon={icon} color={color} onClick={() => navigate(path)} />
                  </Grid>
                ))}
              </Grid>
            </CardContent>
          </Card>

          <Card sx={{ mb: 4, boxShadow: "0 2px 12px rgba(0,0,0,0.08)", borderRadius: 2 }}>
            <CardContent>
              <Typography variant="h6" sx={{ fontWeight: 600, mb: 3, display: "flex", alignItems: "center", gap: 1 }}>
                <InventoryIcon /> Quick Actions
              </Typography>
              <Stack direction={{ xs: "column", sm: "row" }} spacing={2} flexWrap="wrap" useFlexGap>
                {[
                  ["Dispensing Requests", <RequestsIcon />, "/other-dispensing/dispensing-requests"],
                  ["Items Dispensed", <ReportsIcon />, "/other-dispensing/reports/items-dispensed"],
                  ["Item Balance", <StockIcon />, "/other-dispensing/reports/item-balance"],
                  ["Stock Alerts", <InventoryIcon />, "/inventory-management/stock-alerts"],
                ].map(([label, icon, path]) => (
                  <Button key={label} variant="outlined" startIcon={icon} onClick={() => navigate(path)}>
                    {label}
                  </Button>
                ))}
              </Stack>
            </CardContent>
          </Card>
        </React.Fragment>
      ) : (
        <Box sx={{ display: "flex", justifyContent: "center", alignItems: "center", height: "50vh" }}>
          <Typography variant="h6">No data available.</Typography>
        </Box>
      )}
    </Page>
  );
};

export default Dashboard;
