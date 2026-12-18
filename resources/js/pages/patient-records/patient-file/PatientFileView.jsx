import React, { useCallback, useEffect, useState } from "react";
import {
  Avatar,
  Box,
  Card,
  CardContent,
  Divider,
  Grid,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from "@mui/material";

import { formatDate, formatDateTime, getAge } from "../../../helpers";
import { DetailItem } from "../../../components/DetailsView";
import AgeIcon from "@mui/icons-material/CakeRounded";
import GenderIcon from "@mui/icons-material/WcRounded";
import PhoneIcon from "@mui/icons-material/PhoneRounded";
import PlaceIcon from "@mui/icons-material/PlaceRounded";
import PaymentIcon from "@mui/icons-material/PaymentsRounded";
import ItemIcon from "@mui/icons-material/MedicalServicesRounded";
import DoctorIcon from "@mui/icons-material/PersonRounded";
import GlassIcon from "@mui/icons-material/VisibilityRounded";
import ReturnIcon from "@mui/icons-material/ReplayRounded";
import EventIcon from "@mui/icons-material/EventRounded";
import useFetch from "../../../hooks/useFetch";

const PDF_BLUE = "#039be5";
const PDF_LINE = "1px solid #666666";

/** Section title: the blue bar of the printed clinical note (PatientFilePDF). */
const Subheader = ({ title, style }) => (
  <Typography
    component="div"
    sx={{
      bgcolor: PDF_BLUE,
      color: "#fff",
      fontSize: 13,
      fontWeight: 500,
      lineHeight: 1.4,
      px: 1.5,
      py: 0.5,
      borderRadius: "5px",
      wordBreak: "break-word",
      ...style,
    }}
  >
    {title}
  </Typography>
);

/** Tables and text as in the PDF: thin dark lines, grey heading rows, small print, no cards. */
const pdfLook = {
  "& .MuiCard-root, & .MuiTableContainer-root": {
    boxShadow: "none !important",
    border: "none !important",
    borderRadius: 0,
    bgcolor: "transparent",
  },
  "& .MuiTable-root": { borderCollapse: "collapse" },
  "& .MuiTableRow-root:hover": { backgroundColor: "inherit !important" },
  "& .MuiTableCell-root": {
    border: `${PDF_LINE} !important`,
    px: 1,
    py: 0.5,
    fontSize: 13,
    lineHeight: 1.45,
    color: "text.primary",
    verticalAlign: "top",
  },
  "& .MuiTableHead-root .MuiTableCell-root, & .pdf-grey .MuiTableCell-root": {
    backgroundColor: "#F5F5F5 !important",
    fontWeight: "bold",
  },
  "& .MuiTableHead-root .pdf-caption .MuiTableCell-root": { backgroundColor: "#fff !important" },
};

/** A table whose first row is its title, as the PDF draws Diagnosis, Medicine, ... */
const CaptionRow = ({ title, span }) => (
  <TableRow className="pdf-caption">
    <TableCell colSpan={span} sx={{ fontWeight: "bold" }}>
      {title}
    </TableCell>
  </TableRow>
);

const DiagnosisCard = ({ title, diagnosisType, items }) => (
  <TableContainer sx={{ overflowX: "auto" }}>
    <Table size="small" className="no-hover-highlight">
      <TableHead>
        <CaptionRow title={title} span={3} />
        <TableRow>
          <TableCell sx={{ fontWeight: "bold", width: "15%" }}>S/N</TableCell>
          <TableCell sx={{ fontWeight: "bold" }}>Disease Name</TableCell>
          <TableCell sx={{ fontWeight: "bold" }}>Disease Code</TableCell>
        </TableRow>
      </TableHead>
      <TableBody>
        {(items || [])
          .filter((e) => e.diagnosis_type === diagnosisType)
          .map((item, index) => (
            <TableRow key={index}>
              <TableCell>{index + 1}</TableCell>
              <TableCell sx={{ wordBreak: "break-word" }}>{item.disease?.name}</TableCell>
              <TableCell>{item.disease?.code}</TableCell>
            </TableRow>
          ))}
      </TableBody>
    </Table>
  </TableContainer>
);

const ConsultationItemsCard = ({ title, consultationType, items }) => {
  const getStatusLabel = (status) => {
    if (status === "Pending") {
      return "Not Paid";
    }

    if (consultationType === "Pharmacy" || consultationType === "Glass") {
      if (status === "Served") {
        return "Dispensed";
      }
    }

    return status;
  };

  return (
    <TableContainer sx={{ overflowX: "auto" }}>
      <Table size="small" className="no-hover-highlight">
        <TableHead>
          <CaptionRow title={title} span={5} />
          <TableRow>
            <TableCell sx={{ fontWeight: "bold", width: "10%" }}>S/N</TableCell>
            <TableCell sx={{ fontWeight: "bold" }}>Item Name</TableCell>
            <TableCell sx={{ fontWeight: "bold" }}>Qty</TableCell>
            <TableCell sx={{ fontWeight: "bold" }}>
              {consultationType === "Pharmacy" ? "Dosage" : "Comments"}
            </TableCell>
            <TableCell sx={{ fontWeight: "bold" }}>Status</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {(items || [])
            .filter((e) => e.consultation_type && e.consultation_type.name === consultationType)
            .map((item, index) => (
              <TableRow key={index}>
                <TableCell>{index + 1}</TableCell>
                <TableCell sx={{ wordBreak: "break-word" }}>{item.item?.name || "N/A"}</TableCell>
                <TableCell>{item.quantity}</TableCell>
                <TableCell sx={{ wordBreak: "break-word" }}>
                  {consultationType === "Pharmacy" ? item.dosage : item.comments}
                </TableCell>
                <TableCell>{getStatusLabel(item.status)}</TableCell>
              </TableRow>
            ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
};

const PatientFileView = ({ consultationId, patient: patientProp, ...rest }) => {
  const [loading, setLoading] = useState(false);

  const {
    data: consultation,
    loading: loadingConsultation,
    error: consultationError,
    handleFetch,
  } = useFetch(
    `api/consultations/${consultationId}`,
    {
      with_diagnoses: "Yes",
      with_items: "Yes",
      with_item_templates: "Yes",
      with_visual_acuity: "Yes",
      with_external_examination: "Yes",
      with_refraction: "Yes",
      with_fundoscopy: "Yes",
      with_referral: "Yes",
    },
    false,
    null,
    (response) => {
      const result = response?.data?.data ?? response?.data;
      return result;
    }
  );

  // Auto-fetch consultation data when component mounts
  useEffect(() => {
    if (consultationId && !consultation && !loadingConsultation) {
      handleFetch();
    }
  }, [consultationId, patientProp?.id, consultation, loadingConsultation, handleFetch]);


  const renderHistoryTaking = () => {
    if (!consultation) return null;

    return (
      <Box sx={{ mb: 2 }}>
        <Subheader title="History Taking" style={{ mb: 1 }} />
        <TableContainer 
          component={Card}
          sx={{
            overflowX: 'auto',
            '& .MuiTable-root': {
              minWidth: 600,
            }
          }}
        >
          <Table size="small">
            <TableHead>
              <TableRow className="pdf-grey">
                <TableCell sx={{ fontWeight: "bold", minWidth: 150 }}>Chief Complaint</TableCell>
                <TableCell sx={{ fontWeight: "bold", minWidth: 150 }}>History of Present Illness</TableCell>
                <TableCell sx={{ fontWeight: "bold", minWidth: 150 }}>Family History</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              <TableRow>
                <TableCell sx={{ wordBreak: 'break-word' }}>{consultation.chief_complaint || ""}</TableCell>
                <TableCell sx={{ wordBreak: 'break-word' }}>{consultation.history_present_illness || ""}</TableCell>
                <TableCell sx={{ wordBreak: 'break-word' }}>{consultation.family_history || ""}</TableCell>
              </TableRow>
              <TableRow className="pdf-grey">
                <TableCell sx={{ fontWeight: "bold" }}>General Health</TableCell>
                <TableCell sx={{ fontWeight: "bold" }}>Family Ocular History</TableCell>
                <TableCell sx={{ fontWeight: "bold" }}>Family General History</TableCell>
              </TableRow>
              <TableRow>
                <TableCell sx={{ wordBreak: 'break-word' }}>{consultation.general_health || ""}</TableCell>
                <TableCell sx={{ wordBreak: 'break-word' }}>{consultation.family_ocular_history || ""}</TableCell>
                <TableCell sx={{ wordBreak: 'break-word' }}>{consultation.family_general_history || ""}</TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </TableContainer>
      </Box>
    );
  };

  const renderVisualAcuity = () => {
    if (!consultation?.visual_acuity) return null;

    const va = consultation.visual_acuity;
    return (
      <Box sx={{ mb: 2 }}>
        <Subheader title="Visual Acuity (VA)" style={{ mb: 1 }} />
        <TableContainer 
          component={Card}
          sx={{
            overflowX: 'auto',
            '& .MuiTable-root': {
              minWidth: 500,
            }
          }}
        >
          <Table size="small">
            <TableHead>
              <TableRow className="pdf-grey">
                <TableCell></TableCell>
                <TableCell sx={{ fontWeight: "bold" }} colSpan={2}>Unaided</TableCell>
                <TableCell sx={{ fontWeight: "bold" }} colSpan={2}>Aided</TableCell>
              </TableRow>
              <TableRow className="pdf-grey">
                <TableCell></TableCell>
                <TableCell sx={{ fontWeight: "bold" }}>RE</TableCell>
                <TableCell sx={{ fontWeight: "bold" }}>LE</TableCell>
                <TableCell sx={{ fontWeight: "bold" }}>RE</TableCell>
                <TableCell sx={{ fontWeight: "bold" }}>LE</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              <TableRow>
                <TableCell sx={{ fontWeight: "bold" }}>VA</TableCell>
                <TableCell>{va.unaided_re_va}</TableCell>
                <TableCell>{va.unaided_le_va}</TableCell>
                <TableCell sx={{ wordBreak: 'break-word' }}>{va.aided_re_va} {va.aided_re_va_description}</TableCell>
                <TableCell sx={{ wordBreak: 'break-word' }}>{va.aided_le_va} {va.aided_le_va_description}</TableCell>
              </TableRow>
              <TableRow>
                <TableCell sx={{ fontWeight: "bold" }}>PH</TableCell>
                <TableCell>{va.unaided_re_ph}</TableCell>
                <TableCell>{va.unaided_le_ph}</TableCell>
                <TableCell></TableCell>
                <TableCell></TableCell>
              </TableRow>
              <TableRow>
                <TableCell sx={{ fontWeight: "bold" }}>IPD</TableCell>
                <TableCell>{va.unaided_ipd}</TableCell>
                <TableCell></TableCell>
                <TableCell></TableCell>
                <TableCell></TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </TableContainer>
      </Box>
    );
  };

  const renderExternalExamination = () => {
    if (!consultation?.external_examination) return null;

    const ee = consultation.external_examination;
    return (
      <Box sx={{ mb: 2 }}>
        <Subheader title="External Examination" style={{ mb: 1 }} />
        <TableContainer 
          component={Card}
          sx={{
            overflowX: 'auto',
            '& .MuiTable-root': {
              minWidth: 400,
            }
          }}
        >
          <Table size="small">
            <TableHead>
              <TableRow className="pdf-grey">
                <TableCell sx={{ fontWeight: "bold", minWidth: 120 }}></TableCell>
                <TableCell sx={{ fontWeight: "bold" }}>RE</TableCell>
                <TableCell sx={{ fontWeight: "bold" }}>LE</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              <TableRow>
                <TableCell sx={{ fontWeight: "bold" }}>LID</TableCell>
                <TableCell sx={{ wordBreak: 'break-word' }}>{ee.re_lid}</TableCell>
                <TableCell sx={{ wordBreak: 'break-word' }}>{ee.le_lid}</TableCell>
              </TableRow>
              <TableRow>
                <TableCell sx={{ fontWeight: "bold" }}>SCLELA</TableCell>
                <TableCell sx={{ wordBreak: 'break-word' }}>{ee.re_sclera}</TableCell>
                <TableCell sx={{ wordBreak: 'break-word' }}>{ee.le_sclera}</TableCell>
              </TableRow>
              <TableRow>
                <TableCell sx={{ fontWeight: "bold" }}>CORNEA</TableCell>
                <TableCell sx={{ wordBreak: 'break-word' }}>{ee.re_cornea}</TableCell>
                <TableCell sx={{ wordBreak: 'break-word' }}>{ee.le_cornea}</TableCell>
              </TableRow>
              <TableRow>
                <TableCell sx={{ fontWeight: "bold" }}>CONJUCTIVA</TableCell>
                <TableCell sx={{ wordBreak: 'break-word' }}>{ee.re_conjuctiva}</TableCell>
                <TableCell sx={{ wordBreak: 'break-word' }}>{ee.le_conjuctiva}</TableCell>
              </TableRow>
              <TableRow>
                <TableCell sx={{ fontWeight: "bold" }}>IRIS</TableCell>
                <TableCell sx={{ wordBreak: 'break-word' }}>{ee.re_iris}</TableCell>
                <TableCell sx={{ wordBreak: 'break-word' }}>{ee.le_iris}</TableCell>
              </TableRow>
              <TableRow>
                <TableCell sx={{ fontWeight: "bold" }}>PUPIL</TableCell>
                <TableCell sx={{ wordBreak: 'break-word' }}>{ee.re_pupil}</TableCell>
                <TableCell sx={{ wordBreak: 'break-word' }}>{ee.le_pupil}</TableCell>
              </TableRow>
              <TableRow>
                <TableCell sx={{ fontWeight: "bold" }}>LENS</TableCell>
                <TableCell sx={{ wordBreak: 'break-word' }}>{ee.re_lens}</TableCell>
                <TableCell sx={{ wordBreak: 'break-word' }}>{ee.le_lens}</TableCell>
              </TableRow>
              <TableRow>
                <TableCell sx={{ fontWeight: "bold" }}>IOP</TableCell>
                <TableCell sx={{ wordBreak: 'break-word' }}>{ee.re_iop}</TableCell>
                <TableCell sx={{ wordBreak: 'break-word' }}>{ee.le_iop}</TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </TableContainer>
      </Box>
    );
  };

  const renderFunctionalTests = () => {
    if (!consultation?.functional_tests) return null;

    const ft = consultation.functional_tests;
    return (
      <Box sx={{ mb: 2 }}>
        <Subheader title="Functional Tests" style={{ mb: 1 }} />
        <TableContainer 
          component={Card}
          sx={{
            overflowX: 'auto',
            '& .MuiTable-root': {
              minWidth: 400,
            }
          }}
        >
          <Table size="small">
            <TableHead>
              <TableRow className="pdf-grey">
                <TableCell sx={{ fontWeight: "bold", minWidth: 150 }}></TableCell>
                <TableCell sx={{ fontWeight: "bold" }}>RE</TableCell>
                <TableCell sx={{ fontWeight: "bold" }}>LE</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              <TableRow>
                <TableCell sx={{ fontWeight: "bold" }}>NPC</TableCell>
                <TableCell sx={{ wordBreak: 'break-word' }}>{ft.re_npc}</TableCell>
                <TableCell sx={{ wordBreak: 'break-word' }}>{ft.le_npc}</TableCell>
              </TableRow>
              <TableRow>
                <TableCell sx={{ fontWeight: "bold" }}>NPA</TableCell>
                <TableCell sx={{ wordBreak: 'break-word' }}>{ft.re_npa}</TableCell>
                <TableCell sx={{ wordBreak: 'break-word' }}>{ft.le_npa}</TableCell>
              </TableRow>
              <TableRow>
                <TableCell sx={{ fontWeight: "bold" }}>CONFRONTATION</TableCell>
                <TableCell sx={{ wordBreak: 'break-word' }}>{ft.re_confrontation}</TableCell>
                <TableCell sx={{ wordBreak: 'break-word' }}>{ft.le_confrontation}</TableCell>
              </TableRow>
              <TableRow>
                <TableCell sx={{ fontWeight: "bold" }}>COVER TEST</TableCell>
                <TableCell sx={{ wordBreak: 'break-word' }}>{ft.re_cover_test}</TableCell>
                <TableCell sx={{ wordBreak: 'break-word' }}>{ft.le_cover_test}</TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </TableContainer>
      </Box>
    );
  };

  const renderRefraction = () => {
    if (!consultation?.refraction) return null;

    const ref = consultation.refraction;
    return (
      <Box sx={{ mb: 2 }}>
        <Subheader title="Refraction Details (Subjective)" style={{ mb: 1 }} />
        <TableContainer 
          component={Card}
          sx={{
            overflowX: 'auto',
            '& .MuiTable-root': {
              minWidth: 600,
            }
          }}
        >
          <Table size="small">
            <TableHead>
              <TableRow className="pdf-grey">
                <TableCell sx={{ fontWeight: "bold" }} colSpan={4}>RE</TableCell>
                <TableCell sx={{ fontWeight: "bold" }} colSpan={4}>LE</TableCell>
              </TableRow>
              <TableRow className="pdf-grey">
                <TableCell sx={{ fontWeight: "bold" }}>SPH</TableCell>
                <TableCell sx={{ fontWeight: "bold" }}>CYL</TableCell>
                <TableCell sx={{ fontWeight: "bold" }}>AXIS</TableCell>
                <TableCell sx={{ fontWeight: "bold" }}>VA</TableCell>
                <TableCell sx={{ fontWeight: "bold" }}>SPH</TableCell>
                <TableCell sx={{ fontWeight: "bold" }}>CYL</TableCell>
                <TableCell sx={{ fontWeight: "bold" }}>AXIS</TableCell>
                <TableCell sx={{ fontWeight: "bold" }}>VA</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              <TableRow>
                <TableCell>{ref.sub_re_sph}</TableCell>
                <TableCell>{ref.sub_re_cyl}</TableCell>
                <TableCell>{ref.sub_re_axis}</TableCell>
                <TableCell>{ref.sub_re_va}</TableCell>
                <TableCell>{ref.sub_le_sph}</TableCell>
                <TableCell>{ref.sub_le_cyl}</TableCell>
                <TableCell>{ref.sub_le_axis}</TableCell>
                <TableCell>{ref.sub_le_va}</TableCell>
              </TableRow>
              <TableRow className="pdf-grey">
                <TableCell sx={{ fontWeight: "bold" }}>ADD</TableCell>
                <TableCell sx={{ fontWeight: "bold" }}>VA</TableCell>
                <TableCell></TableCell>
                <TableCell></TableCell>
                <TableCell sx={{ fontWeight: "bold" }}>ADD</TableCell>
                <TableCell sx={{ fontWeight: "bold" }}>VA</TableCell>
                <TableCell></TableCell>
                <TableCell></TableCell>
              </TableRow>
              <TableRow>
                <TableCell>{ref.sub_re_add}</TableCell>
                <TableCell>{ref.sub_re_add_va}</TableCell>
                <TableCell></TableCell>
                <TableCell></TableCell>
                <TableCell>{ref.sub_le_add}</TableCell>
                <TableCell>{ref.sub_le_add_va}</TableCell>
                <TableCell></TableCell>
                <TableCell></TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </TableContainer>
      </Box>
    );
  };

  const renderFundoscopy = () => {
    if (!consultation?.fundoscopy) return null;

    const fund = consultation.fundoscopy;
    return (
      <Box sx={{ mb: 2 }}>
        <Subheader title="Fundoscopy" style={{ mb: 1 }} />
        <TableContainer 
          component={Card}
          sx={{
            overflowX: 'auto',
            '& .MuiTable-root': {
              minWidth: 300,
            }
          }}
        >
          <Table size="small">
            <TableHead>
              <TableRow className="pdf-grey">
                <TableCell sx={{ fontWeight: "bold" }}>RE</TableCell>
                <TableCell sx={{ fontWeight: "bold" }}>LE</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              <TableRow>
                <TableCell sx={{ wordBreak: 'break-word' }}>{fund.re}</TableCell>
                <TableCell sx={{ wordBreak: 'break-word' }}>{fund.le}</TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </TableContainer>
      </Box>
    );
  };

  const renderDiagnosisAndManagement = () => {
    if (!consultation) return null;

    return (
      <Box sx={{ mb: 2 }}>
        <Subheader
          title={
            consultation.patient_direction === "Direct to Doctor"
              ? "Diagnosis & Management"
              : "Management"
          }
          style={{ mb: 1 }}
        />
        <Grid container columnSpacing={1} rowSpacing={1}>
          {consultation.patient_direction === "Direct to Doctor" && (
            <Grid size={{ xs: 12, md: 6 }}>
              <DiagnosisCard
                title="Diagnosis"
                diagnosisType="Final"
                items={consultation.diagnoses}
              />
            </Grid>
          )}
          <Grid size={{ xs: 12, md: 6 }}>
            <ConsultationItemsCard
              title="Medicine"
              consultationType="Pharmacy"
              items={consultation.items}
            />
          </Grid>
          <Grid size={{ xs: 12, md: 6 }}>
            <ConsultationItemsCard
              title="Procedure"
              consultationType="Procedure"
              items={consultation.items}
            />
          </Grid>
          <Grid size={{ xs: 12, md: 6 }}>
            <ConsultationItemsCard
              title="Glass"
              consultationType="Glass"
              items={consultation.items}
            />
          </Grid>
          <Grid size={{ xs: 12, md: 6 }}>
            <ConsultationItemsCard
              title="Others"
              consultationType="Others"
              items={consultation.items}
            />
          </Grid>
        </Grid>
      </Box>
    );
  };

  const renderRemarksAndRecommendation = () => {
    if (!consultation) return null;

    const block = (title, text) => (
      <Grid size={{ xs: 12, md: 6 }}>
        <Typography sx={{ fontWeight: 700, fontSize: 14, color: PDF_BLUE, mb: 0.5 }}>{title}</Typography>
        <Typography sx={{ fontSize: 13, minHeight: 40, whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
          {text || ""}
        </Typography>
      </Grid>
    );

    return (
      <Box sx={{ mb: 2 }}>
        <Subheader title="Remark & Doctor Recommendation" style={{ mb: 1 }} />
        <Grid container columnSpacing={2} rowSpacing={1}>
          {block("Remark", consultation.remarks)}
          {block("Doctor Recommendation", consultation.doctor_comments_remarks)}
        </Grid>
      </Box>
    );
  };

  const renderFollowUp = () => {
    if (!consultation || consultation.status !== "Consulted" || !consultation.patient_to_return) return null;

    const item = (label, value) => (
      <Grid size={{ xs: 12, sm: 6 }} sx={{ display: "flex", fontSize: 13 }}>
        <Box sx={{ fontWeight: 700, flex: 1 }}>{label}</Box>
        <Box sx={{ width: "60%" }}>{value || ""}</Box>
      </Grid>
    );

    return (
      <Box sx={{ mb: 2 }}>
        <Subheader title="Follow-up Information" style={{ mb: 1 }} />
        <Grid container columnSpacing={2}>
          {item("Patient to Return", consultation.patient_to_return)}
          {item("Return Date", consultation.to_return_date ? formatDate(consultation.to_return_date) : "")}
        </Grid>
      </Box>
    );
  };

  const patient =
    patientProp || consultation?.payment_cache_item?.payment_cache?.check_in?.patient || {};

  if (!consultation) {
    return (
      <Box sx={{ p: { xs: 2, sm: 4 }, textAlign: 'center' }}>
        <Typography variant="body1">
          {loadingConsultation ? 'Loading consultation data...' : 
           consultationError ? `Error: ${consultationError.message || 'Something went wrong'}` :
           'No consultation data available'}
        </Typography>
        {consultationError && (
          <Typography variant="body2" color="error" sx={{ mt: 1 }}>
            Please try again or contact support if the problem persists.
          </Typography>
        )}
      </Box>
    );
  }

  return (
    <Box 
      sx={{ 
        p: { xs: 1, sm: 2 },
        maxWidth: '100%',
        overflowX: 'hidden',
        overflowY: 'auto',
        height: '100%'
      }}
    >
      {/* Patient Information */}
      <Card sx={{ mb: 3, boxShadow: "none !important", "&:hover": { boxShadow: "none !important" } }}>
        <CardContent sx={{ p: { xs: 2, sm: 3 } }}>
          <Stack direction="row" alignItems="center" spacing={1.5} sx={{ mb: 2.5 }}>
            <Avatar sx={{ width: 44, height: 44, bgcolor: "primary.main", fontWeight: 700 }}>
              {(patient.full_name || "?").trim()[0]?.toUpperCase()}
            </Avatar>
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="subtitle1" fontWeight={700} noWrap>
                {patient.full_name}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Patient #{patient.id}
                {consultation.payment_cache_item?.served_at || consultation.created_at
                  ? ` · ${formatDateTime(consultation.payment_cache_item?.served_at || consultation.created_at)}`
                  : ""}
              </Typography>
            </Box>
          </Stack>
          <Grid container spacing={2.5}>
            {[
              ["Age", getAge(patient.date_of_birth), <AgeIcon />],
              ["Gender", patient.gender, <GenderIcon />],
              ["Phone", patient.phone, <PhoneIcon />],
              ["Address", patient.address, <PlaceIcon />],
              [
                "Payment Mode",
                consultation.payment_cache_item?.payment_mode?.name ||
                  consultation.payment_cache_item?.payment_cache?.check_in?.payment_mode?.name,
                <PaymentIcon />,
              ],
              ["Consultation Item", consultation.payment_cache_item?.item?.name, <ItemIcon />],
              ["Consultant", consultation.payment_cache_item?.consultant?.full_name, <DoctorIcon />],
              ["Require Spectacle", consultation.require_glass, <GlassIcon />],
              ["To Return", consultation.patient_to_return, <ReturnIcon />],
              [
                "Return Date",
                consultation.to_return_date ? formatDate(consultation.to_return_date) : null,
                <EventIcon />,
              ],
            ].map(([label, value, icon]) => (
              <Grid key={label} size={{ xs: 12, sm: 6, md: 3 }}>
                <DetailItem label={label} value={value} icon={icon} />
              </Grid>
            ))}
          </Grid>
        </CardContent>
      </Card>

      {/* Consultation Details, laid out as the printed clinical note */}
      <Box sx={pdfLook}>
      {renderHistoryTaking()}
      {renderVisualAcuity()}
      {renderExternalExamination()}
      {renderFunctionalTests()}
      {renderRefraction()}
      {renderFundoscopy()}
      {renderDiagnosisAndManagement()}
      {renderRemarksAndRecommendation()}
      {renderFollowUp()}
      </Box>
    </Box>
  );
};

export default PatientFileView;