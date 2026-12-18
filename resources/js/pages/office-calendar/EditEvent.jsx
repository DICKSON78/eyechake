import React, { useEffect, useRef, useState } from "react";
import { Box, Button, CardActions, CardContent, LinearProgress } from "@mui/material";
import { DeleteRounded as DeleteIcon } from "@mui/icons-material";

import Form from "../../components/Form";
import { useDelete, usePatch, useToast } from "../../hooks";
import { formatError } from "../../helpers";
import EventFields, { eventPayload } from "./EventFields";

const toDate = (value) => (value ? new Date(String(value).replace(" ", "T")) : null);

const EditEvent = ({ event, modal, fetchEvents }) => {
  const addToast = useToast();
  const formRef = useRef();
  const titleRef = useRef();
  const [confirmDelete, setConfirmDelete] = useState(false);

  const [form, setForm] = useState({
    title: event.title || "",
    description: event.description || "",
    location: event.location || "",
    start_date: toDate(event.start_date),
    end_date: toDate(event.end_date),
    color: event.color || "#1976d2",
    event_type: event.event_type || "Other",
    reminder_type: event.reminder_type || "None",
    is_all_day: !!event.is_all_day,
    is_recurring: !!event.is_recurring,
    recurring_pattern: event.recurring_pattern || null,
    recurring_end_date: toDate(event.recurring_end_date),
    status: event.status || "Active",
  });

  const { data: saved, loading: saving, error: saveError, handlePatch } = usePatch();
  const { data: deleted, loading: deleting, error: deleteError, handleDelete } = useDelete();

  useEffect(() => {
    const done = saved || deleted;
    if (done) {
      addToast({ message: done.message, severity: "success" });
      fetchEvents();
      modal.close();
    }
  }, [saved, deleted]);

  useEffect(() => {
    const failure = saveError || deleteError;
    if (failure) addToast({ message: formatError(failure), severity: "error" });
  }, [saveError, deleteError]);

  const handleSubmit = () => {
    if (formRef.current.validate()) handlePatch(`api/office-calendar/${event.id}`, eventPayload(form));
  };

  return (
    <React.Fragment>
      {saving || deleting ? <LinearProgress /> : null}
      <CardContent>
        <Form ref={formRef}>
          <EventFields form={form} setForm={setForm} titleRef={titleRef} />
        </Form>
      </CardContent>
      <CardActions sx={{ px: 3, pb: 2 }}>
        {confirmDelete ? (
          <React.Fragment>
            <Button color="error" variant="contained" disabled={deleting} onClick={() => handleDelete(`api/office-calendar/${event.id}`)}>
              {event.is_recurring ? "Delete all repeats" : "Yes, delete"}
            </Button>
            <Button onClick={() => setConfirmDelete(false)}>Keep</Button>
          </React.Fragment>
        ) : (
          <Button color="error" startIcon={<DeleteIcon />} onClick={() => setConfirmDelete(true)}>
            Delete
          </Button>
        )}
        <Box flexGrow={1} />
        <Button variant="outlined" color="secondary" onClick={() => modal.close()}>
          Cancel
        </Button>
        <Button variant="contained" onClick={handleSubmit} disabled={saving}>
          Save
        </Button>
      </CardActions>
    </React.Fragment>
  );
};

export default EditEvent;
