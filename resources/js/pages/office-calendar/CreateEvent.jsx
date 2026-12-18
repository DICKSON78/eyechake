import React, { useEffect, useRef, useState } from "react";
import { Box, Button, CardActions, CardContent, LinearProgress } from "@mui/material";

import Form from "../../components/Form";
import { usePost, useToast } from "../../hooks";
import { formatError } from "../../helpers";
import EventFields, { eventPayload } from "./EventFields";

const CreateEvent = ({ initialDate, modal, fetchEvents }) => {
  const addToast = useToast();
  const formRef = useRef();
  const titleRef = useRef();

  const [form, setForm] = useState({
    title: "",
    description: "",
    location: "",
    start_date: initialDate || new Date(),
    end_date: null,
    color: "#1976d2",
    event_type: "Meeting",
    reminder_type: "None",
    is_all_day: false,
    is_recurring: false,
    recurring_pattern: null,
    recurring_end_date: null,
  });

  const { data, loading, error, handlePost } = usePost("api/office-calendar", eventPayload(form));

  useEffect(() => {
    if (data) {
      addToast({ message: data.message, severity: "success" });
      fetchEvents();
      modal.close();
    }
  }, [data]);

  useEffect(() => {
    if (error) addToast({ message: formatError(error), severity: "error" });
  }, [error]);

  const handleSubmit = () => {
    if (formRef.current.validate()) handlePost();
  };

  return (
    <React.Fragment>
      {loading ? <LinearProgress /> : null}
      <CardContent>
        <Form ref={formRef}>
          <EventFields form={form} setForm={setForm} titleRef={titleRef} />
        </Form>
      </CardContent>
      <CardActions sx={{ px: 3, pb: 2 }}>
        <Box flexGrow={1} />
        <Button variant="outlined" color="secondary" onClick={() => modal.close()}>
          Cancel
        </Button>
        <Button variant="contained" onClick={handleSubmit} disabled={loading}>
          Save
        </Button>
      </CardActions>
    </React.Fragment>
  );
};

export default CreateEvent;
