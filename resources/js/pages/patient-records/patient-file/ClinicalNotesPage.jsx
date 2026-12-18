import React, { useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Button, Card, Divider, Stack } from "@mui/material";
import ArrowBackIcon from "@mui/icons-material/ArrowBackRounded";

import Page, { Header as PageHeader } from "../../../components/Page";
import { useFetch } from "../../../hooks";
import PatientFileView from "./PatientFileView";
import PatientFilePDF from "./PatientFilePDF";

/** Clinical notes of one consultation, as a page (it used to open in a modal). */
const ClinicalNotesPage = () => {
  const { consultationId } = useParams();
  const navigate = useNavigate();

  // Only to know the patient for the title and the PDF; the notes load in PatientFileView.
  const { data: consultation } = useFetch(
    `api/consultations/${consultationId}`,
    null,
    true,
    null,
    (response) => response?.data?.data ?? response?.data
  );
  const patient = consultation?.payment_cache_item?.payment_cache?.check_in?.patient;

  useEffect(() => {
    document.title = `Clinical Notes - ${window.APP_NAME}`;
  }, []);

  return (
    <Page
      back={false}
      breadcrumbs={[
        { title: "Home" },
        { title: "Patient Records" },
        ...(patient
          ? [{ title: patient.full_name, to: `/patient-records/patients/${patient.id}` }]
          : []),
        { title: "Clinical Notes" },
      ]}
    >
      <Card>
        <PageHeader
          title="Clinical Notes"
          subtitle={patient ? `${patient.full_name} · Patient #${patient.id}` : " "}
          trailing={
            <Stack direction="row" spacing={1}>
              <Button
                variant="outlined"
                startIcon={<ArrowBackIcon />}
                onClick={() => navigate(-1)}
              >
                Back
              </Button>
              {patient ? (
                <PatientFilePDF patient={patient} consultationId={consultationId} />
              ) : null}
            </Stack>
          }
        />
        <Divider />
        <PatientFileView consultationId={consultationId} patient={patient} />
      </Card>
    </Page>
  );
};

export default ClinicalNotesPage;
