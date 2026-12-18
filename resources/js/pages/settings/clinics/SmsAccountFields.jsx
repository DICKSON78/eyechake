import React from "react";
import { Grid, Typography } from "@mui/material";
import TextField from "../../../components/TextField";

/** MACKSMS account of one clinic. Saved keys are never sent back by the server. */
const SmsAccountFields = ({ clinic, onChange }) => {
  const saved = Boolean(clinic?.has_sms_account);
  const keyHelp = saved ? "Leave empty to keep the saved key" : undefined;

  return (
    <>
      <Grid size={12}>
        <Typography variant="subtitle2">SMS Account (MACKSMS)</Typography>
        <Typography variant="body2" color="text.secondary">
          {saved
            ? "This clinic has its own SMS account."
            : "Each clinic uses its own SMS account. Bulk SMS cannot be sent until it is filled in."}
        </Typography>
      </Grid>
      <Grid size={{ xs: 12, md: 4 }}>
        <TextField
          label="Sender Name"
          fullWidth
          defaultValue={clinic?.macksms_sender_id || ""}
          onChange={(value) => onChange({ macksms_sender_id: value })}
        />
      </Grid>
      <Grid size={{ xs: 12, md: 4 }}>
        <TextField
          label="API Key"
          type="password"
          autoComplete="new-password"
          fullWidth
          placeholder={keyHelp}
          onChange={(value) => onChange({ macksms_api_key: value })}
        />
      </Grid>
      <Grid size={{ xs: 12, md: 4 }}>
        <TextField
          label="Secret Key"
          type="password"
          autoComplete="new-password"
          fullWidth
          placeholder={keyHelp}
          onChange={(value) => onChange({ macksms_secret_key: value })}
        />
      </Grid>
    </>
  );
};

export default SmsAccountFields;
