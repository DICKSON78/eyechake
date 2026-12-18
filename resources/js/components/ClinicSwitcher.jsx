import React, { useState } from "react";
import {
  Box,
  Divider,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Typography,
} from "@mui/material";
import CheckIcon from "@mui/icons-material/CheckRounded";
import ClinicIcon from "@mui/icons-material/ApartmentRounded";
import ChevronDownIcon from "@mui/icons-material/ExpandMoreRounded";
import { useNavigate } from "react-router-dom";

import { canManageClinics, openClinic } from "../helpers/activeClinic";

/** Shows the clinic in use. Directors and Admins can also switch to another one. */
const ClinicSwitcher = ({ user }) => {
  const navigate = useNavigate();
  const [anchorEl, setAnchorEl] = useState(null);

  if (!user?.clinic) {
    return null;
  }

  // Rounded pill with a light border on the navy top bar.
  const pillSx = {
    display: "inline-flex",
    alignItems: "center",
    gap: 1,
    px: 1.5,
    py: 0.75,
    border: "1px solid rgba(255, 255, 255, 0.14)",
    borderRadius: 999,
    color: "#fff",
    bgcolor: "rgba(255, 255, 255, 0.08)",
    fontSize: 12,
    lineHeight: 1.4,
    whiteSpace: "nowrap",
    textTransform: "none",
    minWidth: 0,
    mr: 1,
    "& svg": { fontSize: 16 },
  };

  const name = (
    <Typography
      component="span"
      fontWeight={600}
      noWrap
      sx={{ color: "inherit", fontSize: 12, maxWidth: { xs: 110, sm: 200 } }}
    >
      {user.clinic.name}
    </Typography>
  );

  if (!canManageClinics(user)) {
    return (
      <Box component="span" sx={pillSx} title="Your clinic">
        <ClinicIcon />
        {name}
      </Box>
    );
  }

  const close = () => setAnchorEl(null);

  return (
    <React.Fragment>
      <Box
        component="button"
        type="button"
        aria-label={`Clinic: ${user.clinic.name}. Change clinic`}
        aria-haspopup="menu"
        title="Active clinic"
        onClick={(event) => setAnchorEl(event.currentTarget)}
        sx={{
          ...pillSx,
          cursor: "pointer",
          fontFamily: "inherit",
          transition: "background-color 160ms ease",
          "&:hover": { bgcolor: "rgba(255, 255, 255, 0.14)" },
        }}
      >
        <ClinicIcon />
        {name}
        <ChevronDownIcon sx={{ opacity: 0.7 }} />
      </Box>
      <Menu
        anchorEl={anchorEl}
        open={Boolean(anchorEl)}
        onClose={close}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
        slotProps={{
          paper: {
            sx: {
              mt: 1.25,
              minWidth: 240,
              p: 1,
              borderRadius: "18px",
              border: "1px solid #dae2ed",
              boxShadow: "0px 8px 24px 0px rgba(140, 149, 159, 0.16)",
              "& .MuiMenuItem-root": { borderRadius: "12px", fontSize: 14 },
            },
          },
        }}
      >
        {(user.clinics || []).map((clinic) => {
          const selected = clinic.id === user.clinic_id;

          return (
            <MenuItem
              key={clinic.id}
              selected={selected}
              onClick={() => (selected ? close() : openClinic(clinic.id))}
            >
              <ListItemIcon sx={{ color: "inherit" }}>
                {selected ? <CheckIcon fontSize="small" /> : null}
              </ListItemIcon>
              <ListItemText
                primary={clinic.name}
                secondary={clinic.status === "Active" ? null : clinic.status}
              />
            </MenuItem>
          );
        })}
        <Divider />
        <MenuItem
          onClick={() => {
            close();
            navigate("/director/clinics");
          }}
        >
          <ListItemText inset>All clinics</ListItemText>
        </MenuItem>
      </Menu>
    </React.Fragment>
  );
};

export default ClinicSwitcher;
