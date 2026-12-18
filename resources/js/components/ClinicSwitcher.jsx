import React, { useState } from "react";
import {
  Button,
  Divider,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Typography,
} from "@mui/material";
import CheckIcon from "@mui/icons-material/CheckRounded";
import ClinicIcon from "@mui/icons-material/LocalHospitalRounded";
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

  const name = (
    <Typography
      variant="body2"
      fontWeight={600}
      noWrap
      sx={{ color: "inherit", mx: 0.5, maxWidth: { xs: 110, sm: 220 } }}
    >
      {user.clinic.name}
    </Typography>
  );

  if (!canManageClinics(user)) {
    return name;
  }

  const close = () => setAnchorEl(null);

  return (
    <React.Fragment>
      <Button
        color="inherit"
        variant="outlined"
        size="small"
        aria-label={`Clinic: ${user.clinic.name}. Change clinic`}
        aria-haspopup="menu"
        startIcon={<ClinicIcon />}
        endIcon={<ChevronDownIcon />}
        sx={{ color: "inherit", borderColor: "currentColor", textTransform: "none" }}
        onClick={(event) => setAnchorEl(event.currentTarget)}
      >
        {name}
      </Button>
      <Menu
        anchorEl={anchorEl}
        open={Boolean(anchorEl)}
        onClose={close}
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
