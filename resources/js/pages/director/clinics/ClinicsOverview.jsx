import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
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
import AddIcon from "@mui/icons-material/AddRounded";
import EditIcon from "@mui/icons-material/EditRounded";

import Page, { Header as PageHeader } from "../../../components/Page";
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
  { field: "net", headerName: "Net" },
  { field: "pending_bills", headerName: "Pending Bills" },
  { field: "patients_seen", headerName: "Patients Seen" },
  { field: "new_patients", headerName: "New Patients" },
  { field: "employees", headerName: "Employees" },
  { field: "low_stock_items", headerName: "Low Stock Items" },
];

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
              <Button
                variant="contained"
                startIcon={<AddIcon />}
                onClick={openCreateModal}
              >
                New Clinic
              </Button>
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

          <Grid
            container
            spacing={2}
            mb={3}
          >
            {figures.slice(0, 5).map(({ field, headerName }) => (
              <Grid
                item
                md
                sm={6}
                xs={12}
                key={field}
              >
                <Card variant="outlined">
                  <CardContent>
                    <Typography
                      variant="body2"
                      color="textSecondary"
                    >
                      {headerName}, all clinics
                    </Typography>
                    <Typography
                      variant="h6"
                      fontWeight={700}
                      color={data.totals[field] < 0 ? "error" : "textPrimary"}
                    >
                      {signedNumber(data.totals[field])}
                    </Typography>
                  </CardContent>
                </Card>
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
