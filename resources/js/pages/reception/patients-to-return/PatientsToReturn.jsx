import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Divider,
  Grid,
  IconButton,
  Stack,
  Tooltip,
  Typography,
} from "@mui/material";
import {
  EventNoteRounded as CalendarIcon,
  VisibilityRounded as ViewIcon,
  RefreshRounded as RefreshIcon,
  StarRounded as VipIcon,
  BusinessRounded as BusinessIcon,
  VolunteerActivismRounded as OutreachIcon,
  CheckCircleRounded as CheckInIcon,
  WarningRounded as OverdueIcon,
  PersonRounded as PersonIcon,
  PhoneRounded as PhoneIcon,
  EmailRounded as EmailIcon,
  PaymentsRounded as PaymentIcon,
  MedicalServicesRounded as DoctorIcon,
  HistoryRounded as HistoryIcon,
  SickRounded as ComplaintIcon,
  StickyNote2Rounded as NotesIcon,
  TodayRounded as TodayIcon,
} from "@mui/icons-material";
import { orange, red, green, blue } from "@mui/material/colors";

import Page, { Header as PageHeader } from "../../../components/Page";
import Table from "../../../components/Table";
import InfoCard from "../../dashboard/InfoCard";
import DetailsView from "../../../components/DetailsView";
import Modal from "../../../components/Modal";
import { useFetch, useToast } from "../../../hooks";
import { formatError, numberFormat } from "../../../helpers";

import DashboardSection from "../../../components/DashboardSection";
import EventSectionIcon from "@mui/icons-material/EventRounded";
const PatientsToReturn = () => {
  const navigate = useNavigate();
  const addToast = useToast();
  const modalRef = useRef();

  const [params, setParams] = useState({
    start_date: undefined,
    end_date: undefined,
  });

  const { data, loading, error, handleFetch } = useFetch(
    "api/patients-to-return/this-week",
    params,
    true,
    {
      summary: {
        total: 0,
        today: 0,
        this_week: 0,
        overdue: 0,
      },
      data: [],
      start_date: undefined,
      end_date: undefined,
    },
    (response) => response.data.data
  );

  useEffect(() => {
    document.title = `Patients Scheduled to Return - ${window.APP_NAME}`;
  }, []);

  useEffect(() => {
    if (error) {
      addToast({ message: formatError(error), severity: "error" });
    }
  }, [error, addToast]);

  const handleCheckIn = (patientId) => {
    navigate(`/reception/patients/${patientId}/check-in`);
  };

  const handleViewRecord = (patientId) => {
    navigate(`/reception/patients/${patientId}/records/patient-file`);
  };

  const handleViewDetails = (patient) => {
    const status = getStatusColor(patient.status);
    const patientDetails = (
      <DetailsView
        header={{
          title: patient.patient_name,
          subtitle: `Patient #${patient.patient_number || "-"}`,
          chips: [
            {
              label: patient.status === "today" ? "Returns today" : patient.status === "overdue" ? "Overdue" : "Upcoming",
              color: status.color,
              icon: status.icon,
            },
            ...(patient.is_vip ? [{ label: "VIP", color: "warning", icon: <VipIcon /> }] : []),
            ...(patient.is_businessperson ? [{ label: "Business", color: "warning", icon: <BusinessIcon /> }] : []),
            ...(patient.is_outreach ? [{ label: "Outreach", color: "success", icon: <OutreachIcon /> }] : []),
          ],
        }}
        sections={[
          {
            title: "Contact",
            items: [
              { label: "Phone Number", value: patient.phone, icon: <PhoneIcon /> },
              { label: "Email", value: patient.email, icon: <EmailIcon /> },
              {
                label: "Gender & Age",
                value: [patient.gender, patient.age ? `${patient.age} years` : null].filter(Boolean).join(" · "),
                icon: <PersonIcon />,
              },
              { label: "Payment Mode", value: patient.payment_mode, icon: <PaymentIcon /> },
            ],
          },
          {
            title: "Visit",
            items: [
              { label: "Doctor", value: patient.doctor, icon: <DoctorIcon /> },
              { label: "Last Visit", value: patient.consultation_date_display, icon: <HistoryIcon /> },
              {
                label: "Return Date",
                value: patient.to_return_date_display || [patient.returnDay, patient.returnDate].filter(Boolean).join(", "),
                icon: <CalendarIcon />,
              },
              { label: "Chief Complaint", value: patient.chief_complaint, icon: <ComplaintIcon />, wide: true, hidden: !patient.chief_complaint },
              { label: "Notes", value: patient.remarks, icon: <NotesIcon />, wide: true, hidden: !patient.remarks },
            ],
          },
        ]}
        footer={
          <Stack direction="row" spacing={1} justifyContent="flex-end">
            <Button variant="outlined" startIcon={<ViewIcon />} onClick={() => { modalRef.current.close(); handleViewRecord(patient.patient_id); }}>
              Patient File
            </Button>
            <Button variant="contained" startIcon={<CheckInIcon />} onClick={() => { modalRef.current.close(); handleCheckIn(patient.patient_id); }}>
              Check In
            </Button>
          </Stack>
        }
      />
    );

    modalRef.current.open("Patient Details", patientDetails, "md");
  };

  const getStatusColor = (status) => {
    switch (status) {
      case "today":
        return { bg: orange[50], border: orange[300], icon: <TodayIcon />, color: "warning" };
      case "overdue":
        return { bg: red[50], border: red[300], icon: <OverdueIcon />, color: "error" };
      default:
        return { bg: blue[50], border: blue[300], icon: <CalendarIcon />, color: "info" };
    }
  };

  // Flatten all patients from all day groups
  const allPatients = data?.data
    ? data.data.flatMap((dayGroup) =>
        (dayGroup.patients || []).map((patient) => ({
          ...patient,
          returnDate: dayGroup.date_display,
          returnDay: dayGroup.day_name,
          status: dayGroup.status,
        }))
      )
    : [];

  // Sort patients: overdue first, then today, then upcoming
  const sortedPatients = [...allPatients].sort((a, b) => {
    const statusOrder = { overdue: 0, today: 1, upcoming: 2 };
    const statusDiff = (statusOrder[a.status] ?? 3) - (statusOrder[b.status] ?? 3);
    if (statusDiff !== 0) return statusDiff;
    return new Date(a.to_return_date || a.returnDate) - new Date(b.to_return_date || b.returnDate);
  });

  return (
    <Page
      breadcrumbs={[
        { title: "Home" },
        { title: "Reception" },
        { title: "Patients Scheduled to Return" },
      ]}
    >
      {/* Same cards as the main dashboard. */}
      <DashboardSection title="This Week" icon={<EventSectionIcon />}>
        <Grid container spacing={3} mb={3}>
        {[
          ["Total This Week", data.summary?.total, <CalendarIcon />, blue[500]],
          ["Returning Today", data.summary?.today, <TodayIcon />, orange[500]],
          ["Overdue", data.summary?.overdue, <OverdueIcon />, red[500]],
          ["Days This Week", data.summary?.this_week, <CalendarIcon />, green[500]],
        ].map(([title, value, icon, color]) => (
          <Grid size={{ xs: 12, sm: 6, md: 3 }} key={title}>
            <InfoCard title={title} count={numberFormat(value || 0)} icon={icon} color={color} />
          </Grid>
        ))}
      </Grid>
      </DashboardSection>

      <Card>
        <PageHeader
          title="Patients Scheduled to Return This Week"
          subtitle="Overdue first, then today, then the rest of the week"
          trailing={
            <Tooltip title="Refresh">
              <span>
                <IconButton onClick={handleFetch} disabled={loading}>
                  <RefreshIcon />
                </IconButton>
              </span>
            </Tooltip>
          }
        />
        <Divider />
        <CardContent>
          <Table
            loading={loading}
            items={sortedPatients}
            hidePaginationFooter
            noItemsOverlayMessage="No patients scheduled to return this week"
            columns={[
              {
                field: "patient_name",
                headerName: "Patient Name",
                renderCell: (patient) => (
                  <Box>
                    <Typography variant="body2" fontWeight={500}>
                      {patient.patient_name}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      #{patient.patient_number}
                    </Typography>
                  </Box>
                ),
              },
              {
                field: "phone",
                headerName: "Phone",
                valueGetter: (patient) => patient.phone || "N/A",
              },
              {
                field: "returnDate",
                headerName: "Return Date",
                renderCell: (patient) => (
                  <Box>
                    <Typography variant="body2">{patient.returnDay}</Typography>
                    <Typography variant="caption" color="text.secondary">
                      {patient.returnDate}
                    </Typography>
                  </Box>
                ),
              },
              {
                field: "status",
                headerName: "Status",
                renderCell: (patient) => {
                  const status = getStatusColor(patient.status);
                  return (
                    <Chip
                      icon={status.icon}
                      label={patient.status === "today" ? "Today" : patient.status === "overdue" ? "Overdue" : "Upcoming"}
                      color={status.color}
                      size="small"
                    />
                  );
                },
              },
              {
                field: "actions",
                headerName: "Actions",
                renderCell: (patient) => (
                  <Stack direction="row" spacing={0.5}>
                    <Tooltip title="View Details">
                      <IconButton size="small" color="primary" onClick={() => handleViewDetails(patient)}>
                        <ViewIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                    <Tooltip title="Check In">
                      <IconButton size="small" color="success" onClick={() => handleCheckIn(patient.patient_id)}>
                        <CheckInIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  </Stack>
                ),
              },
            ]}
          />
        </CardContent>
      </Card>
      <Modal ref={modalRef} />
    </Page>
  );
};

export default PatientsToReturn;