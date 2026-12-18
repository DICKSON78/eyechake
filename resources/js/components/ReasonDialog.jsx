import React, { useState } from "react";
import {
  Avatar,
  Box,
  Button,
  CardActions,
  CardContent,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { EditNoteRounded as ReasonIcon } from "@mui/icons-material";

/**
 * Asks for a written reason before a sensitive action (a write-off, deleting a payment...).
 * The reason is saved with the action and shown to the Director on the review list.
 */
const ReasonDialog = ({
  message,
  label = "Reason",
  okLabel = "Continue",
  onCancel,
  onOk,
}) => {
  const [reason, setReason] = useState("");
  const [touched, setTouched] = useState(false);
  const missing = reason.trim().length < 3;

  const submit = () => {
    setTouched(true);
    if (!missing) {
      onOk(reason.trim());
    }
  };

  return (
    <React.Fragment>
      <CardContent>
        <Stack
          direction="row"
          spacing={2}
          alignItems="flex-start"
          mb={2}
        >
          <Avatar>
            <ReasonIcon />
          </Avatar>
          <Typography sx={{ pt: 1 }}>{message}</Typography>
        </Stack>
        <TextField
          autoFocus
          fullWidth
          multiline
          minRows={2}
          size="small"
          label={label}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          error={touched && missing}
          helperText={
            touched && missing
              ? "Please write the reason."
              : "The Director will see this reason."
          }
        />
      </CardContent>
      <CardActions>
        <Box flexGrow={1} />
        <Button
          variant="outlined"
          size="large"
          color="secondary"
          sx={{ mr: 1 }}
          onClick={onCancel}
        >
          Cancel
        </Button>
        <Button
          variant="contained"
          size="large"
          onClick={submit}
        >
          {okLabel}
        </Button>
      </CardActions>
    </React.Fragment>
  );
};

export default ReasonDialog;
