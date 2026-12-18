import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import VisibilityIcon from "@mui/icons-material/VisibilityOutlined";
import VisibilityOffIcon from "@mui/icons-material/VisibilityOffOutlined";
import ErrorIcon from "@mui/icons-material/ErrorOutlineRounded";

import { usePost } from "../hooks";
import { formatError } from "../helpers";
import { getDefaultRoute } from "../helpers/privileges";
import { clearActiveClinic } from "../helpers/activeClinic";
import SystemPreloader from "../components/SystemPreloader";

const LOGO_URL = "/logo-mark.png";

const colors = {
  primary: "#00225f",
  primaryDark: "#001640",
  primaryLight: "#E8EDF6",
  bg: "#fafafa", // theme background.default, as inside the system
  card: "#FFFFFF",
  border: "#dae2ed", // theme card border
  text: "#0F172A",
  muted: "#64748B",
  placeholder: "#94A3B8",
};

const inputSx = {
  width: "100%",
  boxSizing: "border-box",
  padding: "12px 14px",
  border: `1px solid ${colors.primary}`,
  borderRadius: "14px",
  outline: "none",
  color: colors.text,
  background: colors.card,
  fontSize: 14,
  fontFamily: "inherit",
  transition: "border-color 160ms ease, box-shadow 160ms ease",
  "&::placeholder": { color: colors.placeholder },
  "&:focus": {
    borderColor: colors.primaryDark,
    boxShadow: `0 0 0 3px ${colors.primaryLight}`,
  },
};

const labelSx = {
  display: "block",
  mb: 1,
  color: colors.text,
  fontSize: 13,
  fontWeight: 600,
};

const Auth = () => {
  const navigate = useNavigate();

  const [formData, setFormData] = useState({ username: "", password: "" });
  const [showPassword, setShowPassword] = useState(false);
  const [logoFailed, setLogoFailed] = useState(false);
  const { data, loading, error, handlePost } = usePost("/api/auth/login");

  useEffect(() => {
    document.title = `Login - ${window.APP_NAME}`;

    // Already signed in: go straight to the dashboard.
    if (localStorage.getItem("token")) {
      navigate(getDefaultRoute({}), { replace: true });
    }
  }, []);

  useEffect(() => {
    if (data?.data?.user && data?.data?.token) {
      window.user = data.data.user;
      clearActiveClinic();
      window.localStorage.setItem("token", data.data.token);
      navigate(getDefaultRoute(data.data.user || {}), { replace: true });
    }
  }, [data, navigate]);

  const handleSubmit = (event) => {
    event.preventDefault();
    if (formData.username && formData.password) {
      handlePost("/api/auth/login", formData);
    }
  };

  return (
    <>
    {/* Shown while signing in; the layout keeps it up until the system has loaded. */}
    {loading || data?.data?.token ? <SystemPreloader /> : null}
    <Box
      sx={{
        display: "grid",
        placeItems: "center",
        minHeight: "100vh",
        p: 3,
        bgcolor: colors.bg,
      }}
    >
      <Box sx={{ width: "100%", maxWidth: 420 }}>
        <Box
          sx={{
            p: { xs: 3, sm: 3.5 },
            // Same card as inside the system (theme Paper "outlined-elevation").
            border: `1px solid ${colors.border}`,
            borderRadius: "6px",
            boxShadow: "0px 8px 24px 0px rgba(140, 149, 159, 0.08)",
            bgcolor: colors.card,
          }}
        >
          {/* Logo */}
          <Box
            sx={{
              display: "grid",
              placeItems: "center",
              width: 56,
              height: 56,
              mx: "auto",
              mb: 1.75,
              borderRadius: "16px",
              border: `1px solid ${colors.border}`,
              bgcolor: "#fff",
              overflow: "hidden",
            }}
          >
            {logoFailed ? (
              <Typography sx={{ color: colors.primary, fontWeight: 700, fontSize: 18 }}>
                S
              </Typography>
            ) : (
              <Box
                component="img"
                src={LOGO_URL}
                alt="SIKAF Eye Care"
                onError={() => setLogoFailed(true)}
                sx={{ width: 48, height: 48, objectFit: "contain" }}
              />
            )}
          </Box>

          {/* Heading */}
          {/* Centred with flex so no other text-align style can move it. */}
          <Box
            sx={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              textAlign: "center !important",
              mb: 2.5,
            }}
          >
            <Typography
              sx={{
                m: 0,
                mb: 0.75,
                textAlign: "center !important",
                color: colors.primary,
                fontSize: 10,
                fontWeight: 700,
                letterSpacing: "0.18em",
                textTransform: "uppercase",
              }}
            >
              Sign in
            </Typography>
            <Typography
              component="h1"
              sx={{ m: 0, textAlign: "center !important", color: colors.text, fontSize: 24, fontWeight: 600 }}
            >
              Welcome back
            </Typography>
            <Typography sx={{ mt: 0.75, textAlign: "center !important", color: colors.muted, fontSize: 13 }}>
              Access your {window.APP_NAME || "EyeCare"} workspace
            </Typography>
          </Box>

          {/* Error */}
          {error ? (
            <Box
              role="alert"
              sx={{
                display: "flex",
                alignItems: "center",
                gap: 1.25,
                mb: 2.5,
                px: 1.75,
                py: 1.5,
                border: "1px solid rgba(239, 68, 68, 0.24)",
                borderRadius: "14px",
                bgcolor: "rgba(239, 68, 68, 0.06)",
                color: "#B91C1C",
                fontSize: 13,
              }}
            >
              <ErrorIcon sx={{ fontSize: 18 }} />
              <span>{formatError(error)}</span>
            </Box>
          ) : null}

          {/* Form */}
          <Box component="form" onSubmit={handleSubmit} noValidate={false}>
            <Box sx={{ mb: 1.5 }}>
              <Box component="label" htmlFor="username" sx={labelSx}>
                Username
              </Box>
              <Box
                component="input"
                id="username"
                name="username"
                type="text"
                autoComplete="username"
                autoFocus
                required
                placeholder="Enter your username"
                value={formData.username}
                onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                sx={inputSx}
              />
            </Box>

            <Box sx={{ mb: 1.5 }}>
              <Box
                sx={{
                  display: "flex",
                  alignItems: "baseline",
                  justifyContent: "space-between",
                  mb: 1,
                }}
              >
                <Box component="label" htmlFor="password" sx={{ ...labelSx, mb: 0 }}>
                  Password
                </Box>
                <Typography sx={{ fontSize: 12, color: colors.placeholder, whiteSpace: "nowrap" }}>
                  <Box component="span" sx={{ display: { xs: "none", sm: "inline" } }}>
                    Forgot password? Ask your administrator
                  </Box>
                  <Box component="span" sx={{ display: { xs: "inline", sm: "none" } }}>
                    Forgot password? Ask admin
                  </Box>
                </Typography>
              </Box>
              <Box sx={{ position: "relative" }}>
                <Box
                  component="input"
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  placeholder="••••••••"
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  sx={{ ...inputSx, pr: 6 }}
                />
                <Box
                  component="button"
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  title={showPassword ? "Hide password" : "Show password"}
                  sx={{
                    position: "absolute",
                    top: 0,
                    bottom: 0,
                    right: 0,
                    display: "flex",
                    alignItems: "center",
                    pr: 1.75,
                    border: 0,
                    background: "none",
                    cursor: "pointer",
                    color: colors.primary,
                    "&:hover": { color: colors.primaryDark },
                  }}
                >
                  {showPassword ? (
                    <VisibilityOffIcon sx={{ fontSize: 19 }} />
                  ) : (
                    <VisibilityIcon sx={{ fontSize: 19 }} />
                  )}
                </Box>
              </Box>
            </Box>

            <Button
              type="submit"
              fullWidth
              disableElevation
              variant="contained"
              disabled={loading}
              startIcon={loading ? <CircularProgress size={16} color="inherit" /> : null}
              sx={{
                mt: 0.5,
                py: 1.4,
                borderRadius: 999,
                bgcolor: colors.primary,
                fontSize: 13,
                fontWeight: 600,
                textTransform: "none",
                transition: "transform 160ms ease, background-color 160ms ease",
                "&:hover": {
                  bgcolor: colors.primaryDark,
                  transform: "translateY(-1px)",
                },
                "&.Mui-disabled": { bgcolor: colors.primary, color: "#fff", opacity: 0.6 },
              }}
            >
              {loading ? "Signing in..." : "Sign in"}
            </Button>
          </Box>
        </Box>

        <Typography
          sx={{
            mt: 2,
            pt: 2,
            borderTop: `1px solid ${colors.border}`,
            display: "flex",
            justifyContent: "center",
            textAlign: "center !important",
            fontSize: 12,
            color: colors.muted,
          }}
        >
          Eye Care Management System
        </Typography>
      </Box>
    </Box>
    </>
  );
};

export default Auth;
