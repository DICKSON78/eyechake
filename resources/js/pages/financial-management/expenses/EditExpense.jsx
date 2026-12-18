import React, { useEffect, useRef, useState } from "react";
import {
  Box,
  Button,
  CardActions,
  CardContent,
  CardHeader,
  Divider,
  Grid,
  LinearProgress,
  Typography,
  Stack,
  Alert,
} from "@mui/material";
import Card from "@mui/material/Card";
import Form from "../../../components/Form";
import TextField from "../../../components/TextField";
import Select from "../../../components/Select";
import DatePicker from "../../../components/DatePicker";

import { useFetch, usePatch, useToast } from "../../../hooks";
import {
  formatDateForDb,
  formatError,
  getValidationRules,
  numberFormat,
} from "../../../helpers";

const validationRules = getValidationRules();

const EditExpense = ({ item, modal, fetchExpenses }) => {
  const addToast = useToast();

  const formRef = useRef();
  const categoryRef = useRef();
  const totalAmountRef = useRef();
  const descriptionRef = useRef();
  const dateRef = useRef();

  const { data: categories } = useFetch(
    "api/expense-categories",
    {
      status: "Active",
      per_page: 500,
    },
    true,
    [],
    (response) => response.data.data.data
  );

  const [formData, setFormData] = useState({
    category_id: item.category_id,
    total_amount: item.total_amount,
    description: item.description,
    expense_date: new Date(item.expense_date),
  });

  const { data, loading, error, handlePatch } = usePatch(
    `api/expenses/${item.id}`,
    {
      ...formData,
      expense_date: formatDateForDb(formData.expense_date),
    }
  );

  useEffect(() => {
    if (data) {
      addToast({ message: data.message, severity: "success" });
      window.setTimeout(() => {
        fetchExpenses();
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
      handlePatch();
    }
  };

  const total = parseFloat(formData.total_amount) || 0;
  const paid = parseFloat(item.paid_amount) || 0;
  const balance = Math.max(0, total - paid);

  const SummaryRow = ({ label, value, strong, color }) => (
    <Stack direction="row" justifyContent="space-between" alignItems="center" py={1}>
      <Typography variant="body2" color="text.secondary">
        {label}
      </Typography>
      <Typography variant={strong ? "subtitle1" : "body2"} fontWeight={strong ? 700 : 600} color={color}>
        {value}
      </Typography>
    </Stack>
  );

  return (
    <React.Fragment>
      {loading && <LinearProgress />}
      <CardContent>
        <Grid container spacing={2}>
          <Grid size={{ xs: 12, md: 7 }}>
            <Card variant="outlined">
              <CardHeader title="Expense Details" />
              <Divider />
              <CardContent>
                <Form ref={formRef}>
                  <Select
                    ref={categoryRef}
                    label="Category"
                    fullWidth
                    required
                    options={categories}
                    optionsLabel="name"
                    optionsValue="id"
                    value={formData.category_id}
                    onChange={(value) => setFormData({ ...formData, category_id: value })}
                    containerProps={{ mb: 2 }}
                  />
                  <Grid container spacing={2} sx={{ mb: 2 }}>
                    <Grid size={{ xs: 12, sm: 6 }}>
                      <DatePicker
                        ref={dateRef}
                        label="Expense Date"
                        fullWidth
                        required
                        value={formData.expense_date || null}
                        onChange={(value) =>
                          setFormData({ ...formData, expense_date: !isNaN(value) ? value : null })
                        }
                      />
                    </Grid>
                    <Grid size={{ xs: 12, sm: 6 }}>
                      <TextField
                        ref={totalAmountRef}
                        label="Total Amount (TZS)"
                        fullWidth
                        required
                        type="number"
                        placeholder="0.00"
                        defaultValue={formData.total_amount}
                        rules={[
                          validationRules.number,
                          (value) => value >= 0 || "Amount cannot be negative.",
                          (value) =>
                            parseFloat(value) >= paid ||
                            `Cannot be less than what is already paid (${numberFormat(paid)}).`,
                        ]}
                        onChange={(value) => setFormData({ ...formData, total_amount: value })}
                      />
                    </Grid>
                  </Grid>
                  <TextField
                    ref={descriptionRef}
                    label="Description"
                    fullWidth
                    multiline
                    rows={3}
                    placeholder="What was this expense for?"
                    defaultValue={formData.description}
                    onChange={(value) => setFormData({ ...formData, description: value })}
                  />
                </Form>
              </CardContent>
              <Divider />
              <Box p={2}>
                <Button
                  disabled={loading}
                  fullWidth
                  variant="contained"
                  color="primary"
                  size="large"
                  onClick={handleSubmit}
                >
                  {loading ? "Saving..." : "Save Changes"}
                </Button>
              </Box>
            </Card>
          </Grid>
          <Grid size={{ xs: 12, md: 5 }}>
            <Card variant="outlined">
              <CardHeader title="Payment Summary" />
              <Divider />
              <CardContent>
                <SummaryRow label="Total Amount" value={numberFormat(total)} />
                <Divider />
                <SummaryRow label="Paid" value={numberFormat(paid)} color="success.main" />
                <Divider />
                <SummaryRow
                  label="Balance"
                  value={numberFormat(balance)}
                  strong
                  color={balance > 0 ? "error.main" : "success.main"}
                />
                <Alert severity="info" variant="outlined" sx={{ mt: 2 }}>
                  Payments are added or removed from the Payments button on the expense list.
                </Alert>
              </CardContent>
            </Card>
          </Grid>
        </Grid>
      </CardContent>
      <CardActions>
        <Box flexGrow={1} />
        <Button variant="outlined" size="large" color="secondary" onClick={() => modal.close()}>
          Close
        </Button>
      </CardActions>
    </React.Fragment>
  );
};

export default EditExpense;
