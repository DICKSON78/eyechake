import React from "react";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Grid,
  List,
  ListItem,
  ListItemText,
  Paper,
  Stack,
  Typography,
} from "@mui/material";
import {
  Assignment as ReportIcon,
  PersonOff as InactiveIcon,
  HowToReg as ActiveIcon,
  People as PeopleIcon,
} from "@mui/icons-material";
import { blue, green, orange, purple } from "@mui/material/colors";
import { useNavigate } from "react-router-dom";
import { useFetch } from "../../../hooks";
import { formatDate } from "../../../helpers";
import InfoCard from "../../dashboard/InfoCard";

import DashboardSection from "../../../components/DashboardSection";
import BadgeSectionIcon from "@mui/icons-material/BadgeRounded";
const EmployeeManagementDashboard = () => {
  const navigate = useNavigate();
  const { data: response, loading, error } = useFetch("api/employee-management/dashboard");
  const data = response?.data;

  if (error) {
    return <Alert severity="error">Failed to load the employee dashboard.</Alert>;
  }

  if (loading || !data) {
    return (
      <Box sx={{ display: "flex", justifyContent: "center", py: 8 }}>
        <CircularProgress />
      </Box>
    );
  }

  const cards = [
    { title: "Total Employees", count: data.total_employees, icon: <PeopleIcon />, color: blue[500] },
    { title: "Active Employees", count: data.active_employees, icon: <ActiveIcon />, color: green[500] },
    { title: "Inactive Employees", count: data.total_employees - data.active_employees, icon: <InactiveIcon />, color: orange[500] },
    { title: "Reports This Month", count: data.reports_this_month, icon: <ReportIcon />, color: purple[500] },
  ];

  return (
    <Box sx={{ flexGrow: 1, p: 3 }}>
      <Typography variant="h4" gutterBottom>
        Employee Management Dashboard
      </Typography>

      <DashboardSection title="Employees Overview" icon={<BadgeSectionIcon />}>
        <Grid container spacing={3}>
        {cards.map((card) => (
          <Grid size={{ xs: 12, sm: 6, md: 3 }} key={card.title}>
            <InfoCard {...card} />
          </Grid>
        ))}

        <Grid size={{ xs: 12, md: 6 }}>
          <Paper sx={{ p: 2 }}>
            <Typography variant="h6">Recently Added Employees</Typography>
            <List>
              {data.recent_employees.map((employee) => (
                <ListItem key={employee.id} disableGutters>
                  <ListItemText
                    primary={employee.name}
                    secondary={[employee.role, employee.created_at && formatDate(employee.created_at)]
                      .filter(Boolean)
                      .join(" · ")}
                  />
                </ListItem>
              ))}
            </List>
          </Paper>
        </Grid>

        <Grid size={{ xs: 12, md: 6 }}>
          <Paper sx={{ p: 2 }}>
            <Typography variant="h6" gutterBottom>
              Quick Actions
            </Typography>
            <Stack direction="row" spacing={2}>
              <Button variant="outlined" onClick={() => navigate("/user-management/users")}>
                Manage Employees
              </Button>
              <Button variant="outlined" onClick={() => navigate("/user-management/users/new")}>
                Add Employee
              </Button>
            </Stack>
          </Paper>
        </Grid>
      </Grid>
      </DashboardSection>
    </Box>
  );
};

export default EmployeeManagementDashboard;
