import React from "react";
import Box from "@mui/material/Box";
import { keyframes } from "@mui/material/styles";

const fade = keyframes`
  from { opacity: 0; }
  to { opacity: 1; }
`;

const shake = keyframes`
  0%, 100% { transform: translateX(0) rotate(0); }
  20% { transform: translateX(-6px) rotate(-2deg); }
  40% { transform: translateX(6px) rotate(2deg); }
  60% { transform: translateX(-4px) rotate(-1deg); }
  80% { transform: translateX(4px) rotate(1deg); }
`;

/**
 * The system's loading screen: the clinic logo shaking, nothing else.
 * Full screen by default; with fullScreen={false} it fills the content area.
 * The same design is in resources/views/app.blade.php for the very first load.
 */
const SystemPreloader = ({ fullScreen = true }) => (
  <Box
    role="status"
    aria-live="polite"
    aria-label="Loading"
    sx={{
      display: "grid",
      placeItems: "center",
      bgcolor: "#fafafa",
      ...(fullScreen
        ? { position: "fixed", inset: 0, zIndex: 2000 }
        : { minHeight: "60vh" }),
    }}
  >
    <Box sx={{ textAlign: "center", animation: `${fade} 0.3s ease-out` }}>
      <Box
        sx={{
          display: "grid",
          placeItems: "center",
          width: 76,
          height: 76,
          mx: "auto",
          borderRadius: "18px",
          border: "1px solid #dae2ed",
          bgcolor: "#fff",
          boxShadow: "0px 8px 24px 0px rgba(140, 149, 159, 0.12)",
          overflow: "hidden",
          animation: `${shake} 0.7s ease-in-out infinite`,
          "@media (prefers-reduced-motion: reduce)": { animation: "none" },
        }}
      >
        <Box
          component="img"
          src="/logo-mark.png"
          alt=""
          sx={{ width: 64, height: 64, objectFit: "contain" }}
        />
      </Box>
    </Box>
  </Box>
);

export default SystemPreloader;
