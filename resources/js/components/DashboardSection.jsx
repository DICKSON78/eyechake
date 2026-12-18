import React from "react";
import { Card, CardContent, Typography } from "@mui/material";

/**
 * A titled group of dashboard cards, in the style of the main dashboard's sections
 * ("Financial Overview", "Reception Department"...). Every module dashboard uses it so
 * all of them look the same.
 */
const DashboardSection = ({ title, icon, children, sx }) => (
  <Card sx={{ mb: 4, boxShadow: "0 2px 12px rgba(0,0,0,0.08)", borderRadius: 2, ...sx }}>
    <CardContent>
      {title ? (
        <Typography
          variant="h6"
          sx={{
            fontWeight: 600,
            mb: 3,
            color: "text.primary",
            display: "flex",
            alignItems: "center",
            gap: 1,
          }}
        >
          {icon}
          {title}
        </Typography>
      ) : null}
      {children}
    </CardContent>
  </Card>
);

export default DashboardSection;
