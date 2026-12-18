import React, { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  Box,
  Button,
  Card,
  CardContent,
  Divider,
  Grid,
  LinearProgress,
  Stack,
  Typography,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
} from "@mui/material";
import {
  ArrowBack as ArrowBackIcon,
  Receipt as ReceiptIcon,
  LocationOn as LocationIcon,
  Phone as PhoneIcon,
  Email as EmailIcon,
  Badge as BadgeIcon,
} from "@mui/icons-material";

import Page, { Header as PageHeader } from "../../../components/Page";
import InvoicePDF from "./InvoicePDF";
import { useFetch, useToast } from "../../../hooks";
import { formatError, numberFormat } from "../../../helpers";

const Invoice = () => {
  const { paymentId } = useParams();
  const navigate = useNavigate();
  const addToast = useToast();

  const [invoiceData, setInvoiceData] = useState(null);
  const [patientFallbackData, setPatientFallbackData] = useState(null);

  useEffect(() => {
    document.title = `Invoice - ${window.APP_NAME}`;
  }, []);

  const {
    data: paymentData,
    loading: loadingPayment,
    error: paymentError,
    handleFetch: refetchPayment,
  } = useFetch(
    paymentId ? `api/patient-item-payments/${paymentId}` : null,
    {
      with_items: "Yes",
      with_patient: "Yes",
    },
    !!paymentId,
    null,
    (response) => {
      try {
        console.log("Raw API response:", response);
        const data = response?.data?.data || response?.data;
        
        if (!data) {
          console.error("No data in response:", response);
          return null;
        }
        
        if (!data.id) {
          console.error("Invalid payment data structure - missing id:", data);
          return null;
        }
        
        // Validate that we have at least some items or first_item
        if (!data.items && !data.first_item) {
          console.warn("Payment data missing items and first_item:", data);
        }
        
        console.log("Processed payment data:", data);
        return data;
      } catch (error) {
        console.error("Error processing payment response:", error);
        return null;
      }
    }
  );

  useEffect(() => {
    const fetchInvoiceData = async () => {
      if (!paymentData) {
        console.log("No payment data available yet");
        return;
      }

      try {
        console.log("Processing invoice data:", paymentData);

        if (!paymentData || !paymentData.id) {
          console.error("Payment data missing or missing id:", paymentData);
          addToast({ message: "Invalid payment data: missing ID", severity: "error" });
          return;
        }

        const items = paymentData.items || [];
        console.log("Invoice items:", items);

        // Improved patient data extraction with multiple fallback methods
        let patient = null;

        // Method 1: Direct patient relationship on payment
        if (paymentData.patient) {
          patient = paymentData.patient;
          console.log("Patient found via direct relationship:", patient);
        }
        // Method 2: Through first_item relationship
        else if (paymentData.first_item?.payment_cache?.check_in?.patient) {
          patient = paymentData.first_item?.payment_cache?.check_in?.patient;
          console.log("Patient found via first_item relationship:", patient);
        }
        // Method 3: Through items array
        else if (items && items.length > 0) {
          // Try each item until we find patient data
          for (const item of items) {
            if (item?.payment_cache?.check_in?.patient) {
              patient = item.payment_cache.check_in.patient;
              console.log("Patient found via item payment_cache:", patient);
              break;
            }
          }
        }

        if (!patient) {
          console.warn("No patient data found, checking alternative paths...");
          // Additional fallback: check if patient data is embedded in any item
          if (items && items.length > 0) {
            const firstItem = items[0];
            console.log("First item structure:", firstItem);

            // Check for alternative patient paths
            if (firstItem?.patient) {
              patient = firstItem.patient;
              console.log("Patient found in item.patient:", patient);
            }
            // Try to get patient from payment_cache relationship if available
            else if (firstItem?.payment_cache?.check_in?.patient) {
              patient = firstItem.payment_cache.check_in.patient;
              console.log("Patient found via alternative payment_cache path:", patient);
            }
          }
        }

        // Fallback: Try to fetch patient data separately if still not found
        if (!patient && items.length > 0) {
          try {
            console.log("Attempting to fetch patient data via fallback API call...");
            // Try to get patient ID from any available source
            let patientId = null;

            // Check items for patient ID
            for (const item of items) {
              if (item?.payment_cache?.check_in?.patient_id) {
                patientId = item.payment_cache.check_in.patient_id;
                break;
              }
            }

            if (patientId) {
              console.log("Found patient ID for fallback fetch:", patientId);
              // In a real implementation, you might want to add a fallback API call here
              // For now, we'll just log that we found the ID
            }
          } catch (fallbackError) {
            console.warn("Fallback patient fetch failed:", fallbackError);
          }
        }

        console.log("Final patient data:", patient);

        if (!items.length) {
          console.error("No items found for payment:", paymentData.id);
          addToast({ message: "No items found for this payment. The invoice cannot be generated.", severity: "error" });
          return;
        }

        // Validate item data structure and provide detailed logging
        const validatedItems = items.map((item, index) => {
          console.log(`Validating item ${index}:`, item);

          if (!item) {
            console.warn(`Item ${index} is null/undefined - skipping`);
            return null;
          }

          // Check for required fields and provide defaults
          const validatedItem = {
            ...item,
            unit_price: Number(item.unit_price) || 0,
            quantity: Number(item.quantity) || 1,
            item: item.item || { name: item.name || 'Unknown Item', id: item.item_id || 'N/A' },
            payment_mode: item.payment_mode || { name: item.payment_mode_name || 'Unknown' },
          };

          // Validate that we have essential data
          if (validatedItem.unit_price <= 0) {
            console.warn(`Item ${index} has invalid unit_price:`, validatedItem.unit_price);
          }
          if (validatedItem.quantity <= 0) {
            console.warn(`Item ${index} has invalid quantity:`, validatedItem.quantity);
          }

          return validatedItem;
        }).filter(item => item !== null);

        console.log("Validated items:", validatedItems);

        if (validatedItems.length === 0) {
          console.error("All items were invalid after validation");
          addToast({ message: "All items in this payment are invalid. Cannot generate invoice.", severity: "error" });
          return;
        }

        // Check if we have patient data - this is critical for invoices
        if (!patient || (!patient.id && !patient.patient_id)) {
          console.warn("No patient data found for invoice generation, using fallback");
          // Still create the invoice data but with a warning - don't show error as it might be recoverable
          if (!patient) {
            console.warn("Patient object is null/undefined, creating fallback");
            // Create a minimal fallback patient object
            patient = {
              full_name: 'Unknown Patient',
              first_name: 'Unknown',
              last_name: 'Patient',
              id: null,
              patient_id: null,
              phone: null,
              email: null,
              address: null
            };
          }
        }

        // Safely get clinic data
        let clinicData = null;
        try {
          if (window?.user?.clinic) {
            clinicData = window.user.clinic;
          }
        } catch (e) {
          console.warn('Failed to access window.user.clinic:', e);
        }

        // Ensure payment data has an id
        if (!paymentData || !paymentData.id) {
          console.error("Payment data is missing or missing id:", paymentData);
          addToast({ message: "Invalid payment data: Payment ID is required", severity: "error" });
          return;
        }

        // Ensure patient is always an object, never null
        const finalPatient = patient || { 
          full_name: 'Unknown Patient', 
          first_name: 'Unknown',
          last_name: 'Patient',
          id: null, 
          patient_id: null,
          phone: null, 
          email: null,
          address: null
        };

        const invoiceDataObj = {
          payment: paymentData,
          items: validatedItems,
          patient: finalPatient,
          clinic: clinicData || null,
        };

        console.log("Final invoice data object:", invoiceDataObj);
        setInvoiceData(invoiceDataObj);

      } catch (error) {
        console.error("Error processing invoice data:", error);
        console.error("Error stack:", error.stack);
        addToast({
          message: `Failed to process invoice data: ${error.message}`,
          severity: "error"
        });
      }
    };

    if (paymentData && paymentData.id) {
      fetchInvoiceData();
    }
  }, [paymentData, addToast]);

  useEffect(() => {
    if (paymentError) {
      const errorMessage = formatError(paymentError);
      addToast({ 
        message: errorMessage || "Failed to load invoice. Please try again.", 
        severity: "error" 
      });
      console.error("Invoice loading error:", paymentError);
    }
  }, [paymentError, addToast]);

  const invoiceNumber = invoiceData?.payment?.id
    ? `PFI-${String(invoiceData.payment.id).padStart(6, '0')}`
    : 'N/A';

  const invoiceDate = invoiceData?.payment?.created_at
    ? new Date(invoiceData.payment?.created_at).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })
    : 'N/A';

  const getSubtotal = () => {
    if (!invoiceData?.items) return 0;
    return invoiceData.items.reduce(
      (acc, item) => acc + (Number(item.unit_price) || 0) * (Number(item.quantity) || 0),
      0
    );
  };

  const subtotal = getSubtotal();
  const discount = Math.max(0, Number(invoiceData?.payment?.discount) || 0);
  const calculatedAmount = Number(invoiceData?.payment?.amount) && Number(invoiceData?.payment?.amount) > 0
    ? Number(invoiceData?.payment?.amount)
    : subtotal;
  const grandTotal = Math.max(0, calculatedAmount - discount);

  if (loadingPayment) {
    return (
      <Page
        back={false}
        title="Invoice"
        breadcrumbs={[
          { title: "Home" },
          { title: "Cashier" },
          { title: "Invoice" },
        ]}
      >
        <Card>
          <CardContent>
            <Box sx={{ display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", height: "50vh", gap: 2 }}>
              <LinearProgress sx={{ width: "50%" }} />
              <Typography variant="body2" color="text.secondary">
                Loading invoice...
              </Typography>
            </Box>
          </CardContent>
        </Card>
      </Page>
    );
  }

  if (paymentError && !invoiceData) {
    return (
      <Page
        back={false}
        title="Invoice"
        breadcrumbs={[
          { title: "Home" },
          { title: "Cashier" },
          { title: "Invoice" },
        ]}
      >
        <Card>
          <CardContent>
            <Box sx={{ display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", height: "50vh", gap: 2 }}>
              <Typography variant="h6" color="error">
                Failed to load invoice
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {formatError(paymentError) || "Invoice not found or an error occurred."}
              </Typography>
              <Button
                variant="contained"
                onClick={() => refetchPayment()}
                sx={{ mt: 2 }}
              >
                Retry
              </Button>
            </Box>
          </CardContent>
        </Card>
      </Page>
    );
  }

  if (!invoiceData || !invoiceData.payment || !invoiceData.payment.id) {
    return (
      <Page
        back={false}
        title="Invoice"
        breadcrumbs={[
          { title: "Home" },
          { title: "Cashier" },
          { title: "Invoice" },
        ]}
      >
        <Card>
          <CardContent>
            <Box sx={{ display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", height: "50vh", gap: 2 }}>
              <Typography variant="h6" color="error">
                Invalid Invoice Data
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {!invoiceData 
                  ? "No invoice data available. The payment may not exist or may have been deleted."
                  : !invoiceData.payment 
                    ? "Payment information is missing."
                    : "Payment ID is missing. Cannot generate invoice."}
              </Typography>
              <Button
                variant="contained"
                onClick={() => navigate(-1)}
                sx={{ mt: 2 }}
              >
                Go Back
              </Button>
            </Box>
          </CardContent>
        </Card>
      </Page>
    );
  }


  const patient = invoiceData.patient || {};
  const clinic = invoiceData.clinic || {};
  const patientName =
    patient.full_name ||
    [patient.first_name, patient.last_name].filter(Boolean).join(" ") ||
    "Unknown Patient";
  const paymentMode =
    invoiceData.items?.[0]?.payment_mode?.name || invoiceData.payment?.mode?.name;
  const items = (invoiceData.items || []).filter((item) => item && (item.item || item.name));

  const Label = ({ children }) => (
    <Typography
      variant="caption"
      color="text.secondary"
      fontWeight={600}
      sx={{ textTransform: "uppercase", letterSpacing: 0.6, display: "block", mb: 1 }}
    >
      {children}
    </Typography>
  );

  const Line = ({ icon: Icon, children }) =>
    children ? (
      <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 0.5 }}>
        <Icon sx={{ fontSize: 16, color: "text.disabled" }} />
        <Typography variant="body2" color="text.secondary">
          {children}
        </Typography>
      </Stack>
    ) : null;

  const Row = ({ label, value }) => (
    <Stack direction="row" justifyContent="space-between" spacing={2} sx={{ py: 0.75 }}>
      <Typography variant="body2" color="text.secondary">
        {label}
      </Typography>
      <Typography variant="body2" fontWeight={500} textAlign="right">
        {value || "-"}
      </Typography>
    </Stack>
  );

  return (
    <Page
      back={false}
      title="Invoice"
      breadcrumbs={[
        { title: "Home" },
        { title: "Cashier" },
        { title: "Invoices", to: "/payment-center/invoices" },
        { title: invoiceNumber },
      ]}
    >
      <Card>
        <PageHeader
          title={`Invoice ${invoiceNumber}`}
          subtitle={invoiceDate}
          leading={<ReceiptIcon color="primary" />}
          trailing={
            <Stack direction="row" spacing={1}>
              <Button
                variant="outlined"
                startIcon={<ArrowBackIcon />}
                onClick={() => navigate(-1)}
              >
                Back
              </Button>
              {items.length > 0 && (
                <InvoicePDF
                  payment={invoiceData.payment}
                  items={invoiceData.items || []}
                  patient={
                    invoiceData.patient || {
                      full_name: "Unknown Patient",
                      first_name: "Unknown",
                      last_name: "Patient",
                    }
                  }
                  clinic={invoiceData.clinic}
                />
              )}
            </Stack>
          }
        />
        <Divider />

        <CardContent sx={{ p: { xs: 2, sm: 4 } }}>
          {/* From / Bill To / Payment */}
          <Grid container spacing={4}>
            <Grid size={{ xs: 12, md: 4 }}>
              <Label>From</Label>
              <Typography variant="subtitle1" fontWeight={600} sx={{ mb: 0.5 }}>
                {clinic.name || window.APP_NAME}
              </Typography>
              <Line icon={LocationIcon}>{clinic.address}</Line>
              <Line icon={PhoneIcon}>{clinic.phone}</Line>
              <Line icon={EmailIcon}>{clinic.email}</Line>
            </Grid>

            <Grid size={{ xs: 12, md: 4 }}>
              <Label>Bill To</Label>
              <Typography variant="subtitle1" fontWeight={600} sx={{ mb: 0.5 }}>
                {patientName}
              </Typography>
              <Line icon={BadgeIcon}>
                {patient.patient_id || patient.id ? `Patient ID ${patient.patient_id || patient.id}` : null}
              </Line>
              <Line icon={PhoneIcon}>{patient.phone}</Line>
              <Line icon={LocationIcon}>{patient.address}</Line>
            </Grid>

            <Grid size={{ xs: 12, md: 4 }}>
              <Label>Payment</Label>
              <Row label="Payment Mode" value={paymentMode} />
              {invoiceData.payment?.channel?.name && (
                <Row label="Channel" value={invoiceData.payment.channel.name} />
              )}
              <Row
                label="Processed By"
                value={invoiceData.payment?.creator?.full_name || invoiceData.payment?.creator?.name}
              />
            </Grid>
          </Grid>

          {/* Items */}
          <TableContainer
            sx={{ mt: 4, border: 1, borderColor: "divider", borderRadius: 2 }}
          >
            <Table
              sx={{
                "& .MuiTableHead-root .MuiTableCell-root": { fontWeight: 600 },
                "& .MuiTableBody-root .MuiTableRow-root:last-child .MuiTableCell-root": {
                  borderBottom: 0,
                },
              }}
            >
              <TableHead>
                <TableRow>
                  <TableCell width={56}>#</TableCell>
                  <TableCell>Item / Service</TableCell>
                  <TableCell align="right">Qty</TableCell>
                  <TableCell align="right">Unit Price</TableCell>
                  <TableCell align="right">Amount</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {items.map((item, index) => {
                  const quantity = Number(item?.quantity) || 0;
                  const rate = Number(item?.unit_price) || 0;
                  const unit = item?.item?.unit_of_measure?.name || item?.unit_of_measure?.name;
                  return (
                    <TableRow key={item?.id || `item-${index}`}>
                      <TableCell>{index + 1}</TableCell>
                      <TableCell>
                        <Typography variant="body2" fontWeight={500}>
                          {item?.item?.name || item?.name}
                        </Typography>
                        {(unit || item?.comments) && (
                          <Typography variant="caption" color="text.secondary">
                            {[unit, item?.comments].filter(Boolean).join(" · ")}
                          </Typography>
                        )}
                      </TableCell>
                      <TableCell align="right">{Number.isInteger(quantity) ? quantity : quantity.toFixed(2)}</TableCell>
                      <TableCell align="right">{numberFormat(rate)}</TableCell>
                      <TableCell align="right">{numberFormat(quantity * rate)}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>

          {/* Totals */}
          <Box sx={{ ml: "auto", mt: 3, width: { xs: "100%", sm: 340 } }}>
            <Row label="Sub Total" value={`${numberFormat(subtotal)} TZS`} />
            {discount > 0 && <Row label="Discount" value={`-${numberFormat(discount)} TZS`} />}
            <Divider sx={{ my: 1 }} />
            <Stack direction="row" justifyContent="space-between" sx={{ py: 0.5 }}>
              <Typography variant="subtitle1" fontWeight={700}>
                Total
              </Typography>
              <Typography variant="subtitle1" fontWeight={700} color="primary">
                {numberFormat(grandTotal)} TZS
              </Typography>
            </Stack>
          </Box>
        </CardContent>
      </Card>
    </Page>
  );
};

export default Invoice;
