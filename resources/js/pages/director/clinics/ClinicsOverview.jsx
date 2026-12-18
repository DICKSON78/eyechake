import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Button,
  Card,
  CardActions,
  CardContent,
  CardHeader,
  Avatar,
  Box,
  Chip,
  Typography,
  Divider,
  Grid,
  IconButton,
  Stack,
  Tooltip,
} from "@mui/material";
import AddIcon from "@mui/icons-material/AddRounded";
import EditIcon from "@mui/icons-material/EditRounded";
import ViewIcon from "@mui/icons-material/VisibilityRounded";
import {
  PhoneRounded as PhoneIcon,
  EmailRounded as EmailIcon,
  PlaceRounded as AddressIcon,
  LocalHospitalRounded as ClinicIcon,
} from "@mui/icons-material";
import {
  AccountBalanceWalletRounded as NetProfitIcon,
  AttachMoneyRounded as RevenueIcon,
  GroupRounded as PatientsIcon,
  MoneyOffRounded as ExpensesIcon,
  ShoppingCartRounded as StockIcon,
  PendingActionsRounded as PendingIcon,
} from "@mui/icons-material";
import { blue, cyan, orange, purple, red, teal } from "@mui/material/colors";
import InfoCard from "../../dashboard/InfoCard";

import Page, { Header as PageHeader } from "../../../components/Page";
import { clinicLimitReached, clinicLimitMessage } from "../../../helpers/clinicLimit";
import Table from "../../../components/Table";
import DatePicker from "../../../components/DatePicker";
import Modal from "../../../components/Modal";
import CreateClinic from "../../settings/clinics/CreateClinic";
import EditClinic from "../../settings/clinics/EditClinic";

import { useFetch, useToast } from "../../../hooks";
import { formatDateForDb, formatError, numberFormat } from "../../../helpers";
import { openClinic } from "../../../helpers/activeClinic";

// numberFormat shows negative numbers as zero, which would hide a loss.
const signedNumber = (value) =>
  value < 0 ? `-${numberFormat(Math.abs(value))}` : numberFormat(value);

const figures = [
  { field: "revenue", headerName: "Revenue" },
  { field: "expenses", headerName: "Expenses" },
  { field: "stock_purchases", headerName: "Stock Purchases" },
  { field: "net", headerName: "Net" },
  { field: "pending_bills", headerName: "Pending Bills" },
  { field: "patients_seen", headerName: "Patients Seen" },
  { field: "new_patients", headerName: "New Patients" },
  { field: "employees", headerName: "Employees" },
  { field: "low_stock_items", headerName: "Low Stock Items" },
];

// Contact details and the period's figures for one clinic.
const ClinicView = ({ clinic, period, modal, onEdit, onOpen }) => {
  const contacts = [
    [<PhoneIcon fontSize="small" />, "Phone", clinic.phone],
    [<EmailIcon fontSize="small" />, "Email", clinic.email],
    [<AddressIcon fontSize="small" />, "Address", clinic.address],
  ];
  return (
    <React.Fragment>
      <CardContent>
        <Stack direction="row" spacing={2} alignItems="center" mb={3}>
          <Avatar sx={{ bgcolor: "primary.main", width: 56, height: 56 }}>
            <ClinicIcon />
          </Avatar>
          <Box flexGrow={1}>
            <Typography variant="h6" fontWeight={700}>
              {clinic.name}
            </Typography>
            <Chip
              size="small"
              label={clinic.status}
              color={clinic.status === "Active" ? "success" : "default"}
              sx={{ mt: 0.5, fontWeight: 600 }}
            />
          </Box>
        </Stack>
        <Grid container spacing={2}>
          <Grid size={{ xs: 12, md: 5 }}>
            <Card variant="outlined" sx={{ height: "100%" }}>
              <CardHeader title="Contact Details" />
              <Divider />
              <CardContent>
                {contacts.map(([icon, label, value]) => (
                  <Stack key={label} direction="row" spacing={1.5} alignItems="flex-start" mb={2}>
                    <Box sx={{ color: "text.secondary", mt: 0.25 }}>{icon}</Box>
                    <Box>
                      <Typography variant="caption" color="text.secondary">
                        {label}
                      </Typography>
                      <Typography variant="body2" fontWeight={600} sx={{ wordBreak: "break-word" }}>
                        {value || "-"}
                      </Typography>
                    </Box>
                  </Stack>
                ))}
              </CardContent>
            </Card>
          </Grid>
          <Grid size={{ xs: 12, md: 7 }}>
            <Card variant="outlined" sx={{ height: "100%" }}>
              <CardHeader title="Performance" subheader={period} />
              <Divider />
              <CardContent>
                {figures.map(({ field, headerName }, index) => (
                  <React.Fragment key={field}>
                    {index ? <Divider /> : null}
                    <Stack direction="row" justifyContent="space-between" py={0.75}>
                      <Typography variant="body2" color="text.secondary">
                        {headerName}
                      </Typography>
                      <Typography
                        variant="body2"
                        fontWeight={600}
                        color={field === "net" && clinic.net < 0 ? "error.main" : "text.primary"}
                      >
                        {signedNumber(clinic[field] || 0)}
                      </Typography>
                    </Stack>
                  </React.Fragment>
                ))}
              </CardContent>
            </Card>
          </Grid>
        </Grid>
      </CardContent>
      <CardActions>
        <Box flexGrow={1} />
        <Button variant="outlined" color="secondary" size="large" onClick={() => modal.close()}>
          Close
        </Button>
        <Button variant="outlined" size="large" startIcon={<EditIcon />} onClick={onEdit}>
          Edit
        </Button>
        <Button variant="contained" size="large" onClick={onOpen}>
          Open Clinic
        </Button>
      </CardActions>
    </React.Fragment>
  );
};

const ClinicsOverview = () => {
  const addToast = useToast();
  const navigate = useNavigate();
  const modalRef = useRef();

  const [params, setParams] = useState({
    start_date: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
    end_date: new Date(),
  });

  const { data, loading, error, handleFetch } = useFetch(
    "api/director/clinics-overview",
    {
      start_date: params.start_date ? formatDateForDb(params.start_date) : undefined,
      end_date: params.end_date ? formatDateForDb(params.end_date) : undefined,
    },
    true,
    { clinics: [], totals: {} },
    (response) => response.data.data
  );

  useEffect(() => {
    document.title = `My Clinics - ${window.APP_NAME}`;
  }, []);

  useEffect(() => {
    if (error) {
      addToast({ message: formatError(error), severity: "error" });
    }
  }, [error]);

  const openCreateModal = () =>
    modalRef.current.open(
      "New Clinic",
      <CreateClinic
        modal={modalRef.current}
        clinics={data.clinics}
        fetchClinics={handleFetch}
      />
    );

  const openEditModal = (clinic) =>
    modalRef.current.open(
      "Edit Clinic",
      <EditClinic
        item={clinic}
        modal={modalRef.current}
        fetchClinics={handleFetch}
      />
    );

  const periodLabel = [params.start_date, params.end_date]
    .map((date) => (date ? new Date(date).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) : ""))
    .filter(Boolean)
    .join(" - ");

  const openViewModal = (clinic) =>
    modalRef.current.open(
      "Clinic Details",
      <ClinicView
        clinic={clinic}
        period={periodLabel}
        modal={modalRef.current}
        onEdit={() => openEditModal(clinic)}
        onOpen={() => openClinic(clinic.id)}
      />,
      "md"
    );

  return (
    <Page
      breadcrumbs={[
        { title: "Home" },
        { title: "Director" },
        { title: "My Clinics" },
      ]}
    >
      <Card>
        <PageHeader
          title="My Clinics"
          subtitle="Compare all clinics, or open one to work in it"
          trailing={
            <Stack direction="row" spacing={1}>
              <Button
                variant="outlined"
                onClick={() => navigate("/director/branch-performance")}
              >
                Branch Performance
              </Button>
              <Tooltip title={clinicLimitReached(data.clinics.length) ? clinicLimitMessage() : ""}>
                {/* span: a disabled button cannot show a tooltip by itself */}
                <span>
                  <Button
                    variant="contained"
                    startIcon={<AddIcon />}
                    onClick={openCreateModal}
                    disabled={clinicLimitReached(data.clinics.length)}
                  >
                    New Clinic
                  </Button>
                </span>
              </Tooltip>
            </Stack>
          }
        />
        <Divider />
        <CardContent>
          <Grid
            container
            spacing={2}
            mb={2}
          >
            {[
              ["start_date", "Start Date"],
              ["end_date", "End Date"],
            ].map(([field, label]) => (
              <Grid
                item
                md={3}
                sm={6}
                xs={12}
                key={field}
              >
                <DatePicker
                  fullWidth
                  label={label}
                  value={params[field] || null}
                  onChange={(value) =>
                    setParams({ ...params, [field]: !isNaN(value) ? value : null })
                  }
                />
              </Grid>
            ))}
          </Grid>

          {/* Totals of every clinic, in the same cards as the main dashboard. */}
          <Grid
            container
            spacing={3}
            mb={3}
          >
            {[
              ["Total Revenue", data.totals.revenue, <RevenueIcon />, cyan[500]],
              ["Total Expenses", data.totals.expenses, <ExpensesIcon />, red[500]],
              ["Stock Purchases", data.totals.stock_purchases, <StockIcon />, purple[400]],
              ["Net Profit", data.totals.net, <NetProfitIcon />, data.totals.net >= 0 ? teal[500] : orange[500]],
              ["Pending Bills", data.totals.pending_bills, <PendingIcon />, orange[500]],
              ["Patients Seen", data.totals.patients_seen, <PatientsIcon />, blue[500]],
            ].map(([title, value, icon, color]) => (
              <Grid
                size={{ xs: 12, sm: 6, md: 4, lg: 2 }}
                key={title}
              >
                <InfoCard
                  title={title}
                  count={signedNumber(value || 0)}
                  icon={icon}
                  color={color}
                />
              </Grid>
            ))}
          </Grid>

          <Table
            loading={loading}
            columns={[
              {
                field: "name",
                headerName: "Clinic",
                renderCell: (clinic) => (
                  <Stack
                    direction="row"
                    spacing={1}
                    alignItems="center"
                  >
                    <span>{clinic.name}</span>
                    {clinic.status !== "Active" ? (
                      <Chip
                        size="small"
                        label={clinic.status}
                      />
                    ) : null}
                  </Stack>
                ),
              },
              ...figures.map(({ field, headerName }) => ({
                field,
                headerName,
                valueGetter: (clinic) => signedNumber(clinic[field]),
              })),
              {
                field: "actions",
                headerName: "Actions",
                renderCell: (clinic) => (
                  <Stack
                    direction="row"
                    spacing={1}
                    alignItems="center"
                  >
                    <Button
                      size="small"
                      variant="outlined"
                      onClick={() => openClinic(clinic.id)}
                    >
                      Open
                    </Button>
                    <Tooltip title="View">
                      <IconButton
                        size="small"
                        aria-label={`View ${clinic.name}`}
                        onClick={() => openViewModal(clinic)}
                      >
                        <ViewIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                    <Tooltip title="Edit">
                      <IconButton
                        size="small"
                        aria-label={`Edit ${clinic.name}`}
                        onClick={() => openEditModal(clinic)}
                      >
                        <EditIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  </Stack>
                ),
              },
            ]}
            items={data.clinics}
            itemCount={data.clinics.length}
            page={1}
            pageSize={Math.max(25, data.clinics.length)}
            onPageChange={() => {}}
            onPageSizeChange={() => {}}
          />
        </CardContent>
      </Card>
      <Modal ref={modalRef} />
    </Page>
  );
};

export default ClinicsOverview;
