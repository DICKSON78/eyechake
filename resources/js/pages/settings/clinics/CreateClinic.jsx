import React, { useEffect, useRef, useState } from "react";
import {
  Alert,
  Box,
  Button,
  CardActions,
  CardContent,
  Grid,
  LinearProgress,
} from "@mui/material";
import Form from "../../../components/Form";
import TextField from "../../../components/TextField";
import Select from "../../../components/Select";

import { usePost, useToast } from "../../../hooks";
import { formatError } from "../../../helpers";

const CreateClinic = ({ modal, fetchClinics, clinics = [] }) => {
  const addToast = useToast();

  const formRef = useRef();
  const nameRef = useRef();
  const phoneRef = useRef();
  const emailRef = useRef();
  const addressRef = useRef();
  const copyFromRef = useRef();

  const [formData, setFormData] = useState({
    name: undefined,
    phone: undefined,
    email: undefined,
    address: undefined,
    copy_from_clinic_id: undefined, // undefined = start clean
  });

  const { data, loading, error, handlePost } = usePost(
    "api/clinics",
    formData
  );

  useEffect(() => {
    if (data) {
      addToast({ message: data.message, severity: "success" });
      window.setTimeout(() => {
        fetchClinics();
        modal.close();
      }, 1000);
    }
  }, [data]);

  useEffect(() => {
    if (error) {
      addToast({ message: formatError(error), severity: "error" });
    }
  }, [error]);

  const handleSubmit = () => {
    if (formRef.current.validate()) {
      handlePost();
    }
  };

  return (
    <React.Fragment>
      {loading && <LinearProgress />}
      <CardContent>
        <Alert
          severity="info"
          sx={{ mb: 2 }}
        >
          The new clinic starts clean, like a new system: no patients, services, medicines,
          prices or stock, only a "Cash" payment mode. You can instead copy the services,
          medicines and prices of an existing clinic (stock still starts at zero). SMS to
          patients stays off until you turn it on in System Preferences, and the clinic uses
          its own SMS account, which you add under Edit after saving.
        </Alert>
        <Form ref={formRef}>
          <Grid
            container
            spacing={2}
          >
            <Grid size={{ xs: 12, md: 6 }}>
              <TextField
                ref={nameRef}
                label="Clinic Name"
                fullWidth
                required
                onChange={(value) => setFormData({ ...formData, name: value })}
              />
            </Grid>
            <Grid size={{ xs: 12, md: 6 }}>
              <TextField
                ref={phoneRef}
                label="Phone"
                fullWidth
                required
                onChange={(value) => setFormData({ ...formData, phone: value })}
              />
            </Grid>
            <Grid size={{ xs: 12, md: 6 }}>
              <TextField
                ref={emailRef}
                label="Email"
                fullWidth
                onChange={(value) => setFormData({ ...formData, email: value })}
              />
            </Grid>
            <Grid size={{ xs: 12, md: 6 }}>
              <TextField
                ref={addressRef}
                label="Address"
                fullWidth
                onChange={(value) => setFormData({ ...formData, address: value })}
              />
            </Grid>
            {clinics.length ? (
              <Grid size={{ xs: 12, md: 6 }}>
                <Select
                  ref={copyFromRef}
                  label="Start With"
                  fullWidth
                  options={[
                    { id: "clean", name: "Clean (like a new system)" },
                    ...clinics.map((c) => ({ id: c.id, name: `Copy services & prices of ${c.name}` })),
                  ]}
                  optionsLabel="name"
                  optionsValue="id"
                  value={formData.copy_from_clinic_id ?? "clean"}
                  onChange={(value) =>
                    setFormData({
                      ...formData,
                      copy_from_clinic_id: value === "clean" ? undefined : value,
                    })
                  }
                />
              </Grid>
            ) : null}
          </Grid>
        </Form>
      </CardContent>
      <CardActions>
        <Box flexGrow={1} />
        <Button
          variant="outlined"
          size="large"
          color="secondary"
          sx={{ mr: 1 }}
          onClick={() => modal.close()}
        >
          Cancel
        </Button>
        <Button
          variant="contained"
          size="large"
          disabled={loading}
          onClick={handleSubmit}
        >
          Save
        </Button>
      </CardActions>
    </React.Fragment>
  );
};

export default CreateClinic;
