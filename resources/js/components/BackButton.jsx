import React, { createContext, useContext, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import Button from "@mui/material/Button";
import BackIcon from "@mui/icons-material/ArrowBackRounded";

/**
 * Page shows a Back button on detail pages. A page that draws its own Back button
 * (next to its other actions) calls useOwnBackButton() so the two never show together.
 */
export const PageBackContext = createContext(null);

export const useOwnBackButton = () => {
  const context = useContext(PageBackContext);
  useEffect(() => (context ? context.suppress() : undefined), [context]);
};

// The list a record page belongs to: the path up to its first id,
// e.g. /reception/patients/10807/records/patient-file -> /reception/patients.
const listPath = (pathname) => {
  const parts = pathname.split("/");
  const id = parts.findIndex((part) => /^\d+$/.test(part));
  return id > 1 ? parts.slice(0, id).join("/") : "/";
};

/**
 * Goes back to the previous page; opened directly (no history in the app), it goes to
 * `fallback` instead, or else to the list the record belongs to.
 */
const BackButton = ({ fallback, sx, ...rest }) => {
  const navigate = useNavigate();

  const goBack = () => {
    if ((window.history.state?.idx ?? 0) > 0) navigate(-1);
    else navigate(fallback || listPath(window.location.pathname));
  };

  return (
    <Button
      variant="outlined"
      color="primary"
      startIcon={<BackIcon />}
      onClick={goBack}
      sx={{ minWidth: "auto", ...sx }}
      {...rest}
    >
      Back
    </Button>
  );
};

export default BackButton;
