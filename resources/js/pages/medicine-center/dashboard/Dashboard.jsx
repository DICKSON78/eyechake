import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Box,
  Card,
  CardContent,
  CardHeader,
  Divider,
  Grid,
  Typography,
  CircularProgress,
  IconButton,
  Tooltip,
} from "@mui/material";
import {
  MedicationRounded as MedicineIcon,
  Person2Rounded as PatientIcon,
  AssignmentRounded as RequestsIcon,
  CheckCircleRounded as CompletedIcon,
  ScheduleRounded as PendingIcon,
  LibraryBooksRounded as ReportsIcon,
  InventoryRounded as StockIcon,
  TrendingUpRounded as DispensedIcon,
  TrendingUpRounded as StockInIcon,
  TrendingDownRounded as StockOutIcon,
  WarningRounded as WarningIcon,
  ErrorRounded as ExpiredIcon,
  ScheduleRounded as ExpiringIcon,
  RefreshRounded as RefreshIcon,
} from "@mui/icons-material";
import {
  blue,
  cyan,
  green,
  orange,
  purple,
  teal,
  pink,
  red,
  yellow,
  indigo,
  lime,
} from "@mui/material/colors";
import { useTheme } from "@mui/material/styles";

import Page from "../../../components/Page";
import InfoCard from "../../dashboard/InfoCard";
import OptometryDepartmentReportCard from "../../../components/reports/OptometryDepartmentReportCard";
import ChartWrapper from "../../../components/ChartWrapper";
import { useFetch, useToast } from "../../../hooks";
import { formatError, numberFormat, getWeekStartDate, getWeekEndDate } from "../../../helpers";

const Dashboard = () => {
  const navigate = useNavigate();
  const addToast = useToast();
  const theme = useTheme();

  // Set up date parameters for daily filtering (default to today)
  const [dateParams, setDateParams] = useState({
    start_date: new Date().toISOString().split('T')[0],
    end_date: new Date().toISOString().split('T')[0],
  });

  const { data, loading, error, handleFetch } = useFetch(
    "api/medicine-center/dashboard",
    dateParams,
    true,
    {
      summary: {
        total_medicines_dispensed: 0,
        pending_medicines: 0,
        total_medicine_items: 0,
        low_stock_medicines: 0,
        expired_medicines: 0,
        expiring_soon_medicines: 0,
        out_of_stock_medicines: 0,
      },
      statistics: {
        medicines_by_status: [],
        top_medicines: [],
        dispensing_trend: [],
        stock_by_category: [],
        stock_movement: { stock_in: [], stock_out: [] },
        stock_alerts: {
          expired_count: 0,
          expiring_soon_count: 0,
          out_of_stock_count: 0,
        },
      },
    },
    (response) => response.data.data
  );

  const { data: medicineSalesData, loading: medicineSalesLoading } = useFetch(
    "api/patient-payment-cache-items",
    { ...dateParams, consultation_type: "Pharmacy" },
    true,
    null,
    (response) => response.data.data
  );

  const { data: targetsData, loading: targetsLoading } = useFetch(
    "api/department-performance/medicine-center/targets",
    {},
    true,
    null,
    (response) => response.data.data
  );

  // Transform medicine sales data to KPI format
  const transformMedicineSalesToKPIs = (pharmacyData) => {
    console.log('=== PHARMACY MEDICINE SALES DEBUG ==='); // Debug log
    console.log('Pharmacy Medicine Sales Data Debug:', pharmacyData); // Debug log
    console.log('Pharmacy Performance Targets:', targetsData); // Debug log
    
    if (!pharmacyData || !Array.isArray(pharmacyData)) {
      console.log('No medicine data found');
      return [];
    }
    
    // Get medicine sales target from performance targets (units per month)
    const medicineSalesTarget = targetsData?.targets?.medicine_sales?.monthly_target || 1000; // Default to 1000 units
    console.log('Pharmacy Medicine Sales Target (units):', medicineSalesTarget); // Debug log
    
    // Group by medicine name and sum quantities
    const medicineGroups = {};
    pharmacyData.forEach(item => {
      const medicineName = item.item?.name || item.medicine_name || 'Unknown Medicine';
      const quantity = item.quantity || 0;
      
      if (!medicineGroups[medicineName]) {
        medicineGroups[medicineName] = 0;
      }
      medicineGroups[medicineName] += quantity;
    });
    
    console.log('Pharmacy Medicine Groups:', medicineGroups); // Debug log
    
    // Convert to array and get top medicines
    const topMedicines = Object.entries(medicineGroups)
      .map(([name, totalSold]) => ({ name, totalSold }))
      .sort((a, b) => b.totalSold - a.totalSold)
      .slice(0, 5);
    
    console.log('Pharmacy Top Medicines:', topMedicines); // Debug log
    
    // Create individual KPIs for each medicine with actual sales data
    return topMedicines.map((medicine, index) => {
      const sold = medicine.totalSold || 0;
      const target = medicineSalesTarget; // Target in units per month
      const medicineName = medicine.name;
      
      console.log(`📊 Pharmacy Medicine ${index + 1}:`, { 
        name: medicineName, 
        sold, 
        target,
        hasSales: sold > 0
      }); // Debug log
      
      // Calculate progress percentage based on units sold
      const progressPercentage = target > 0 ? Math.min((sold / target) * 100, 100) : 0;
      
      // Determine status based on actual sales progress
      let status;
      if (sold === 0) {
        status = 'default'; // Zero sales - grey (no sales at all)
      } else if (progressPercentage >= 75) {
        status = 'success'; // Above average - green (75%+)
      } else if (progressPercentage >= 50) {
        status = 'warning'; // Average - purple (50-74%)
      } else {
        status = 'error'; // Below average - red (1-49%)
      }
      
      const result = {
        description: medicineName,
        target: `${numberFormat(target)} units`, // Target in units
        results: `${numberFormat(sold)} units`, // Results in units sold
        status: status,
        _r: sold, // Raw units sold for progress calculation
        _t: target // Raw target value for progress calculation
      };
      
      console.log(`🎯 Final KPI ${index + 1}:`, result); // Debug log
      
      return result;
    });
  };

  const handleRefresh = () => {
    handleFetch();
    addToast({ message: "Dashboard refreshed", severity: "success" });
  };

  useEffect(() => {
    document.title = `Medicine Center Dashboard - ${window.APP_NAME}`;
  }, []);

  useEffect(() => {
    if (error) {
      addToast({ message: formatError(error), severity: "error" });
    }
  }, [error, addToast]);

  if (loading) {
    return (
      <Page title="Medicine Center Dashboard">
        <Box sx={{ display: "flex", justifyContent: "center", alignItems: "center", height: "50vh" }}>
          <CircularProgress />
        </Box>
      </Page>
    );
  }

  return (
    <Page
      title="Medicine Center Dashboard"
      breadcrumbs={[
        { title: "Home" },
        { title: "Medicine Center" },
        { title: "Medicine Center Dashboard" },
      ]}
    >
      <CardHeader
        title="Pharmacy Stock Dashboard"
        titleTypographyProps={{
          variant: "h4",
          fontWeight: 700,
        }}
        action={
          <Tooltip title="Refresh Dashboard">
            <IconButton onClick={handleRefresh} disabled={loading}>
              <RefreshIcon />
            </IconButton>
          </Tooltip>
        }
        sx={{
          p: 0,
          mb: 2,
        }}
      />
      {loading && <div>Loading...</div>}
      {!loading && data ? (
        <React.Fragment>

          {[
            {
              title: "Medicine Stock",
              icon: <MedicineIcon />,
              cards: [
                ["Total Medicine", data.summary?.total_medicine_items, <MedicineIcon />, blue[500], "/medicine-center/medicines"],
                ["Expired Items", data.statistics?.stock_alerts?.expired_count ?? data.summary?.expired_medicines, <ExpiredIcon />, red[500], "/medicine-center/medicine-alerts"],
                ["Expiring Soon (90 days)", data.statistics?.stock_alerts?.expiring_soon_count ?? data.summary?.expiring_soon_medicines, <ExpiringIcon />, orange[500], "/medicine-center/medicine-alerts"],
                ["Out of Stock", data.statistics?.stock_alerts?.out_of_stock_count ?? data.summary?.low_stock_medicines, <WarningIcon />, pink[500], "/medicine-center/medicine-alerts"],
              ],
            },
            {
              title: "Dispensing",
              icon: <DispensedIcon />,
              cards: [
                ["Total Dispensed", data.summary?.total_medicines_dispensed, <CompletedIcon />, green[500], "/dispensing/reports/items-dispensed"],
                ["Pending Requests", data.summary?.pending_medicines, <PendingIcon />, orange[500], "/pharmacy/dispensing-requests"],
              ],
            },
          ].map((group) => (
            <Card key={group.title} sx={{ mb: 4, boxShadow: "0 2px 12px rgba(0,0,0,0.08)", borderRadius: 2 }}>
              <CardContent>
                <Typography
                  variant="h6"
                  sx={{ fontWeight: 600, mb: 3, display: "flex", alignItems: "center", gap: 1 }}
                >
                  {group.icon} {group.title}
                </Typography>
                <Grid container spacing={3}>
                  {group.cards.map(([title, value, icon, color, path]) => (
                    <Grid size={{ xs: 12, sm: 6, md: 3 }} key={title}>
                      <InfoCard
                        title={title}
                        count={numberFormat(value || 0)}
                        icon={icon}
                        color={color}
                        onClick={() => navigate(path)}
                      />
                    </Grid>
                  ))}
                </Grid>
              </CardContent>
            </Card>
          ))}

          {/* Charts Row */}
          <Grid container spacing={3} sx={{ mb: 3 }}>
            {/* Stock by Category Pie Chart */}
            <Grid size={{ xs: 12, md: 6 }}>
              <Card elevation={2}>
                <CardHeader title="Stock by Category" />
                <Divider />
                <CardContent>
                  <ChartWrapper
                    options={{
                      labels: (data.statistics?.stock_by_category || []).map(
                        (e) => e.category || 'Uncategorized'
                      ),
                      chart: {
                        fontFamily: theme.typography.fontFamily,
                        background: "transparent",
                        toolbar: {
                          show: false,
                        },
                      },
                      plotOptions: {
                        pie: {
                          dataLabels: {
                            offset: -16,
                          },
                        },
                      },
                      colors: [
                        blue[400],
                        red[400],
                        cyan[500],
                        green[500],
                        indigo[400],
                        teal[400],
                        purple[400],
                        lime[600],
                        pink[400],
                        yellow[500],
                        orange[400],
                      ],
                      stroke: {
                        show: false,
                        width: 3,
                        colors: (data.statistics?.stock_by_category || []).map(
                          (e) => theme.palette.background.paper
                        ),
                      },
                      dataLabels: {
                        style: {
                          fontSize: 10,
                          fontWeight: 400,
                        },
                        dropShadow: {
                          enabled: false,
                        },
                        formatter: function (val, opts) {
                          const category = opts.w.globals.labels[opts.seriesIndex];
                          const quantity = numberFormat(opts.w.globals.series[opts.seriesIndex]);
                          return `${category}: ${quantity}`;
                        },
                      },
                      tooltip: {
                        y: {
                          formatter: (val, { seriesIndex, w }) => {
                            const item = data.statistics?.stock_by_category?.[seriesIndex];
                            if (item) {
                              return `${numberFormat(item.total_quantity)} units (${item.item_count} items)`;
                            }
                            return numberFormat(val);
                          },
                        },
                      },
                      legend: {
                        position: "bottom",
                        labels: {
                          colors: (data.statistics?.stock_by_category || []).map(
                            (e) => theme.palette.text.secondary
                          ),
                          useSeriesColors: false,
                        },
                        markers: {
                          width: 14,
                          height: 8,
                          radius: 4,
                        },
                      },
                    }}
                    series={(data.statistics?.stock_by_category || []).map(
                      (e) => parseFloat(e.total_quantity) || 0
                    )}
                    type="pie"
                    height={400}
                  />
                </CardContent>
              </Card>
            </Grid>

            {/* Stock In vs Stock Out Graph */}
            <Grid size={{ xs: 12, md: 6 }}>
              <Card elevation={2}>
                <CardHeader title="Stock In vs Stock Out (Last 30 Days)" />
                <Divider />
                <CardContent>
                  <ChartWrapper
                    options={{
                      chart: {
                        type: 'line',
                        fontFamily: theme.typography.fontFamily,
                        background: "transparent",
                        toolbar: {
                          show: false,
                        },
                      },
                      stroke: {
                        curve: 'smooth',
                        width: 3,
                      },
                      xaxis: {
                        categories: (() => {
                          const stockIn = data.statistics?.stock_movement?.stock_in || [];
                          const stockOut = data.statistics?.stock_movement?.stock_out || [];
                          const allDates = [...new Set([
                            ...stockIn.map(item => item.date),
                            ...stockOut.map(item => item.date)
                          ])].sort();
                          return allDates.map(date => {
                            const d = new Date(date);
                            return `${d.getMonth() + 1}/${d.getDate()}`;
                          });
                        })(),
                        labels: {
                          style: {
                            colors: theme.palette.text.secondary,
                          },
                        },
                      },
                      yaxis: {
                        title: {
                          text: 'Quantity',
                          style: {
                            color: theme.palette.text.secondary,
                          },
                        },
                        labels: {
                          style: {
                            colors: theme.palette.text.secondary,
                          },
                          formatter: (val) => numberFormat(val),
                        },
                      },
                      colors: [green[500], red[500]],
                      legend: {
                        position: 'top',
                        labels: {
                          colors: theme.palette.text.secondary,
                        },
                      },
                      tooltip: {
                        y: {
                          formatter: (val) => numberFormat(val) + ' units',
                        },
                      },
                      grid: {
                        borderColor: theme.palette.divider,
                      },
                    }}
                    series={[
                      {
                        name: 'Stock In',
                        data: (() => {
                          const stockIn = data.statistics?.stock_movement?.stock_in || [];
                          const stockOut = data.statistics?.stock_movement?.stock_out || [];
                          const allDates = [...new Set([
                            ...stockIn.map(item => item.date),
                            ...stockOut.map(item => item.date)
                          ])].sort();
                          return allDates.map(date => {
                            const item = stockIn.find(i => i.date === date);
                            return item ? parseFloat(item.quantity) : 0;
                          });
                        })(),
                      },
                      {
                        name: 'Stock Out',
                        data: (() => {
                          const stockIn = data.statistics?.stock_movement?.stock_in || [];
                          const stockOut = data.statistics?.stock_movement?.stock_out || [];
                          const allDates = [...new Set([
                            ...stockIn.map(item => item.date),
                            ...stockOut.map(item => item.date)
                          ])].sort();
                          return allDates.map(date => {
                            const item = stockOut.find(i => i.date === date);
                            return item ? parseFloat(item.quantity) : 0;
                          });
                        })(),
                      },
                    ]}
                    type="line"
                    height={400}
                  />
                </CardContent>
              </Card>
            </Grid>
          </Grid>
          
          {/* OPTOMETRY DEPARTMENT REPORT CARD */}
          <Box sx={{ mt: 4, mb: 2 }}>
            <OptometryDepartmentReportCard />
          </Box>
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
