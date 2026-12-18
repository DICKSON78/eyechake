import React, { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

import {
  Button,
  Card,
  CardContent,
  Divider,
  Grid,
  Stack,
} from "@mui/material";
import {
  SaveRounded as SaveIcon,
  ArrowBackRounded as BackIcon,
} from "@mui/icons-material";

import Page, { Header as PageHeader } from "../../components/Page";
import TextField from "../../components/TextField";
import Select from "../../components/Select";

import { useFetch, usePatch, useToast } from "../../hooks";
import { formatError, getValidationError, numberFormat } from "../../helpers";

const EditMedicine = () => {
  const navigate = useNavigate();
  const { id } = useParams();
  const addToast = useToast();

  const nameRef = useRef();
  const uomRef = useRef();

  const { data: showData, loading: loadingShow, error: showError } = useFetch(
    `api/medicines/${id}`,
    {},
    true,
    null,
    (response) => response.data.data
  );

  const { data: uoms, loading: uomsLoading } = useFetch(
    "api/units-of-measure",
    { per_page: 1000 },
    true,
    { data: [], total: 0 },
    (response) => response.data.data
  );

  const { data: updateData, loading: saving, error: updateError, handlePatch } = usePatch();

  const [form, setForm] = useState({
    name: "",
    code: "",
    generic_name: "",
    brand_name: "",
    unit_of_measure_id: "",
    balance: "",
    unit_buying_price: "",
    selling_price: "",
    minimum_stock: "",
    has_expiry: "No",
    prescription_required: "No",
    controlled_substance: "No",
    expiry_date: null,
  });

  useEffect(() => {
    document.title = `Edit Medicine - ${window.APP_NAME}`;
  }, []);

  useEffect(() => {
    if (showError) {
      addToast({ message: formatError(showError), severity: "error" });
    }
  }, [showError]);

  useEffect(() => {
    if (updateError) {
      addToast({ message: formatError(updateError), severity: "error" });
    }
  }, [updateError]);

  useEffect(() => {
    if (showData) {
      console.log('Medicine data loaded:', showData);
      const m = showData;
      setForm({
        name: m.name || "",
        code: m.code || "",
        generic_name: m.generic_name || "",
        brand_name: m.brand_name || "",
        unit_of_measure_id: m.unit_of_measure_id || "",
        balance: m.balance ?? "",
        unit_buying_price: m.unit_buying_price ?? "",
        selling_price: m.selling_price ?? "",
        minimum_stock: m.minimum_stock ?? "",
        has_expiry: m.has_expiry || "No",
        prescription_required: m.prescription_required || "No",
        controlled_substance: m.controlled_substance || "No",
        expiry_date: m.expiry_date || null,
      });
    }
  }, [showData]);

  const handleChange = (key, value) => setForm({ ...form, [key]: value });

  const submit = () => {
    if (!form.name) {
      addToast({ message: "Medicine name is required", severity: "warning" });
      nameRef.current?.focus();
      return;
    }
    if (!form.unit_of_measure_id) {
      addToast({ message: "Unit of measure is required", severity: "warning" });
      uomRef.current?.focus();
      return;
    }
    handlePatch(`api/medicines/${id}`, form);
  };

  useEffect(() => {
    if (updateData && updateData.success) {
      addToast({ message: "Medicine updated successfully", severity: "success" });
      navigate("/medicine-center/medicines");
    }
  }, [updateData]);

  return (
    <Page
      back={false}
      title="Edit Medicine"
      breadcrumbs={[
        { title: "Home" },
        { title: "Medicine Center" },
        { title: "Medicines", to: "/medicine-center/medicines" },
        { title: "Edit" },
      ]}
    >
      <Card>
        <PageHeader
          title={`Edit Medicine`}
          trailing={
            <Button variant="outlined" startIcon={<BackIcon />} onClick={() => navigate(-1)}>
              Back
            </Button>
          }
        />
        <Divider />
        <CardContent>
          {loadingShow ? (
            <div>Loading medicine data...</div>
          ) : showError ? (
            <div>Error loading medicine: {formatError(showError)}</div>
          ) : (
            <React.Fragment>
              <Grid container spacing={3}>
                <Grid size={{ xs: 12, md: 6 }}>
              <TextField
                inputRef={nameRef}
                label="Medicine Name *"
                value={form.name || ""}
                onChange={(v) => handleChange("name", v || "")}
                fullWidth
              />
            </Grid>
            <Grid size={{ xs: 12, md: 6 }}>
              <TextField label="Code" value={form.code || ""} onChange={(v) => handleChange("code", v || "")} fullWidth />
            </Grid>
            <Grid size={{ xs: 12, md: 6 }}>
              <TextField label="Generic Name" value={form.generic_name || ""} onChange={(v) => handleChange("generic_name", v || "")} fullWidth />
            </Grid>
            <Grid size={{ xs: 12, md: 6 }}>
              <TextField label="Brand Name" value={form.brand_name || ""} onChange={(v) => handleChange("brand_name", v || "")} fullWidth />
            </Grid>
            <Grid size={{ xs: 12, md: 6 }}>
              <Select
                inputRef={uomRef}
                label="Unit of Measure *"
                value={form.unit_of_measure_id || ""}
                onChange={(v) => handleChange("unit_of_measure_id", v)}
                options={(uoms?.data || []).map((u) => ({ value: u.id, label: u.name }))}
                loading={uomsLoading}
                fullWidth
              />
            </Grid>
            <Grid size={{ xs: 12, md: 6 }}>
              <TextField type="number" label="Quantity" value={form.balance ?? ""} onChange={(v) => handleChange("balance", v ? parseFloat(v) : "")} fullWidth />
            </Grid>
            <Grid size={{ xs: 12, md: 6 }}>
              <TextField type="number" label="Unit Price (TZS)" value={form.unit_buying_price ?? ""} onChange={(v) => handleChange("unit_buying_price", v ? parseFloat(v) : "")} fullWidth />
            </Grid>
            <Grid size={{ xs: 12, md: 6 }}>
              <TextField type="number" label="Selling Price (TZS)" value={form.selling_price ?? ""} onChange={(v) => handleChange("selling_price", v ? parseFloat(v) : "")} fullWidth />
            </Grid>
            <Grid size={{ xs: 12, md: 6 }}>
              <TextField type="number" label="Minimum Stock" value={form.minimum_stock ?? ""} onChange={(v) => handleChange("minimum_stock", v ? parseFloat(v) : "")} fullWidth />
            </Grid>
              </Grid>
              <Stack direction="row" spacing={2} sx={{ mt: 3 }}>
                <Button variant="contained" startIcon={<SaveIcon />} disabled={saving || loadingShow} onClick={submit}>
                  Save Changes
                </Button>
                <Button variant="outlined" onClick={() => navigate(-1)}>
                  Cancel
                </Button>
              </Stack>
            </React.Fragment>
          )}
        </CardContent>
      </Card>
    </Page>
  );
};

export default EditMedicine;


