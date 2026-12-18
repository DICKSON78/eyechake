import React, { useEffect, useRef, useState } from "react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";

import { useTheme } from "@mui/material/styles";
import {
  AppBar,
  Box,
  Button,
  Chip,
  Divider,
  Drawer,
  IconButton,
  Menu as MuiMenu,
  MenuItem,
  Popover,
  Stack,
  ThemeProvider,
  Toolbar,
  Tooltip,
  Typography,
  useMediaQuery,
} from "@mui/material";
import {
  AccountBalanceRounded as PaymentIcon,
  AssessmentRounded as ReportsIcon,
  BusinessRounded as MedicineIcon,
  DashboardRounded as DashboardIcon,
  EventNoteRounded as AppointmentIcon,
  ExpandMoreRounded as ChevronDownIcon,
  HomeRounded as HomeIcon,
  LocalHospitalRounded as ConsultationIcon,
  LockRounded as LockIcon,
  LogoutRounded as LogoutIcon,
  ApartmentRounded as ClinicIcon,
  MedicationRounded as PharmacyIcon,
  Person2Rounded as UserIcon,
  RemoveRedEyeRounded as OpticianIcon,
  ScienceRounded as ProcedureIcon,
  SettingsRounded as SettingsIcon,
  ShoppingCartRounded as InventoryIcon,
  VisibilityRounded as EyeIcon,
} from "@mui/icons-material";
import MenuIcon from "../components/icons/Menu";

import darkTheme from "../themes/dark";
import Menu from "../components/Menu";
import ClinicSwitcher from "../components/ClinicSwitcher";
import HeaderClock from "../components/HeaderClock";
import Modal from "../components/Modal";
import ChangePassword from "../pages/auth/ChangePassword";
import SystemPreloader from "../components/SystemPreloader";

import useFetch from "../hooks/useFetch";
import { useFilterContext } from "../contexts/FilterContext";

import { numberFormat, shortName } from "../helpers";
import { canManageClinics, clearActiveClinic } from "../helpers/activeClinic";
import { hasPrivilege, isAdmin } from "../helpers/privileges";

const drawerWidth = 272;

const drawerOpenedMixin = (theme) => ({
  width: drawerWidth,
  transition: theme.transitions.create("width", {
    easing: theme.transitions.easing.sharp,
    duration: theme.transitions.duration.enteringScreen,
  }),
  overflowX: "hidden",
});

const drawerClosedMixin = (theme) => ({
  width: 0,
  transition: theme.transitions.create("width", {
    easing: theme.transitions.easing.sharp,
    duration: theme.transitions.duration.leavingScreen,
  }),
  overflowX: "hidden",
  whiteSpace: "nowrap",
});

const Default = ({ setThemeMode, setUser, smsBalance }) => {
  const notificationsTimer = useRef();
  const modalRef = useRef();
  const location = useLocation();
  const navigate = useNavigate();
  const theme = useTheme();
  const breakpointDownMedium = useMediaQuery(theme.breakpoints.down("md"));
  const { currentFilter } = useFilterContext();
  const breakpointUpMedium = useMediaQuery(theme.breakpoints.up("md"));

  // Only fetch user if we have a token (user is logged in)
  const [hasToken, setHasToken] = useState(!!localStorage.getItem('token'));
  
  // Listen for token changes
  useEffect(() => {
    const checkToken = () => {
      const token = !!localStorage.getItem('token');
      setHasToken(prev => prev !== token ? token : prev);
    };
    // Check immediately
    checkToken();
    // Listen for storage events only (no polling)
    window.addEventListener('storage', checkToken);
    // One-time check after short delay for same-tab login
    const timer = setTimeout(checkToken, 200);
    return () => {
      window.removeEventListener('storage', checkToken);
      clearTimeout(timer);
    };
  }, []);

  // Not signed in: this layout only holds system pages, so go to login
  // (it used to show a blank page).
  useEffect(() => {
    if (!hasToken) {
      navigate("/login", { replace: true });
    }
  }, [hasToken, navigate]);

  const { data: user, loading, error } = useFetch(
    hasToken ? "/api/auth/user" : null,
    null,
    hasToken
  );

  // Extract user data from response
  const userData = user?.data || user;

  // Debug logging for user fetch
  useEffect(() => {
    console.log('[Default Layout] User fetch state:', { loading, error, user: !!userData });
    if (error) {
      console.error('[Default Layout] User fetch error:', error);
    }
  }, [loading, error, userData]);

  // Add a small delay to prevent race conditions with token setting
  const [shouldCheckAuth, setShouldCheckAuth] = useState(false);
  
  useEffect(() => {
    if (hasToken) {
      const timer = setTimeout(() => {
        setShouldCheckAuth(true);
      }, 500); // 500ms delay to ensure token is set
      return () => clearTimeout(timer);
    } else {
      setShouldCheckAuth(false);
    }
  }, [hasToken]);

  const [isDrawerOpen, setIsDrawerOpen] = useState(true);
  const [anchorEl, setAnchorEl] = useState();
  const [isAccountMenuOpen, setIsAccountMenuOpen] = useState(false);
  const [navMenuAnchor, setNavMenuAnchor] = useState({});

  useEffect(() => {
    return () => {
      if (notificationsTimer.current) {
        window.clearInterval(notificationsTimer.current);
      }
    };
  }, []);

  useEffect(() => {
    if (userData) {
      console.log('[Default Layout] User loaded from API:', {
        id: userData.id,
        username: userData.username,
        role: userData.role,
        privileges: userData.privileges,
        privilegesType: typeof userData.privileges,
        privilegesKeys: userData.privileges ? Object.keys(userData.privileges) : [],
        isAdmin: userData.role === 'Admin' || userData.is_admin
      });
      window.user = userData;
      setUser(userData);
      // Trigger a notification refresh once user is present to ensure authenticated fetch
      try {
        if (window.notificationEvents && typeof window.notificationEvents.refresh === 'function') {
          window.notificationEvents.refresh();
        }
      } catch (e) { }
    }
  }, [userData, setUser]);

  useEffect(() => {
    // If we had a token but got an error, the session expired
    if (error && !loading && hasToken && shouldCheckAuth) {
      // Debug logging
      console.log('[Default Layout] Authentication error detected with token:', {
        error,
        currentPath: location.pathname,
        hasToken,
        shouldCheckAuth
      });

      // Clear the invalid token
      localStorage.removeItem('token');

      // Define public routes that don't require authentication
      const publicRoutes = ["/", "/about", "/features", "/appointment", "/contact", "/login"];
      const currentPath = location.pathname;
      const isPublicRoute = publicRoutes.some(route => currentPath === route);

      // Only redirect to login if we're not on a public route AND not already redirecting
      if (!isPublicRoute && !window.sessionStorage.getItem('redirecting_to_login')) {
        console.log('[Default Layout] Session expired, redirecting to login...');
        window.sessionStorage.setItem('redirecting_to_login', 'true');
        navigate("/login");
      }
    }
  }, [error, loading, hasToken, shouldCheckAuth, navigate, location.pathname]);

  const toggleDrawer = () => {
    setIsDrawerOpen(!isDrawerOpen);
  };

  const handleAccountMenuOpen = (event) => {
    setAnchorEl(event.currentTarget);
    setIsAccountMenuOpen(true);
  };

  const handleAccountMenuClose = () => {
    setIsAccountMenuOpen(false);
    setAnchorEl(null);
  };

  const openChangePasswordModal = () => {
    let component = <ChangePassword modal={modalRef.current} />;

    modalRef.current.open("Change Password", component);
  };

  const handleLogout = () => {
    window.localStorage.clear();
    clearActiveClinic();
    navigate("/login");
  };

  const handleNavMenuOpen = (event, menuKey) => {
    setNavMenuAnchor({ ...navMenuAnchor, [menuKey]: event.currentTarget });
  };

  const handleNavMenuClose = (menuKey) => {
    setNavMenuAnchor({ ...navMenuAnchor, [menuKey]: null });
  };

  // Navigation menu structure
  const navigationItems = [
    {
      key: 'dashboard',
      label: 'Dashboard',
      icon: <DashboardIcon />,
      to: '/dashboard',
      show: user?.privileges?.dashboard,
    },
    {
      key: 'reception',
      label: 'Reception',
      icon: <HomeIcon />,
      show: user?.privileges?.reception,
      items: [
        { label: 'Reception Dashboard', to: '/reception/dashboard' },
        { label: 'Patients/Customers', to: '/reception/patients' },
        { label: 'Spectacle Patients', to: '/sales-management/glass-patients' },
        { label: 'Patients to Return', to: '/reception/to-return/patients' },
        { label: 'Sent Messages', to: '/reception/sent-messages' },
        { label: 'Reports', to: '/reception/reports' },
      ],
    },
    {
      key: 'payment',
      label: 'Payment Center',
      icon: <PaymentIcon />,
      show: user?.privileges?.payment_center,
      items: [
        { label: 'Payment Dashboard', to: '/payment-center/dashboard' },
        { label: 'Patients Sent to Cashier', to: '/payment-center/pending-cash-patients' },
        { label: 'Credit Patients Approval', to: '/payment-center/pending-credit-patients' },
        { label: 'Pending Patient Bills', to: '/payment-center/patient-bills/pending' },
        { label: 'Cleared Patient Bills', to: '/payment-center/patient-bills/cleared' },
        { label: 'Expenses', to: '/payment-center/expenses' },
        { label: 'Reports', to: '/payment-center/reports' },
      ],
    },
    {
      key: 'consultation',
      label: 'Consultation',
      icon: <ConsultationIcon />,
      show: user?.privileges?.consultation_room,
      items: [
        { label: 'Consultation Dashboard', to: '/consultation-room/dashboard' },
        { label: 'Patients Sent to Doctor', to: '/consultation-room/consultation-patients/pending' },
        { label: 'Consulted Patients', to: '/consultation-room/consultation-patients/consulted' },
        { label: 'Clinical Notes', to: '/consultation-room/clinical-notes' },
        { label: 'Prescriptions', to: '/consultation-room/prescriptions' },
        { label: 'Eye Examinations', to: '/consultation-room/eye-examinations' },
        { label: 'Reports', to: '/consultation-room/reports' },
      ],
    },
    {
      key: 'optician',
      label: 'Optician Center',
      icon: <OpticianIcon />,
      show: user?.privileges?.optician_center,
      items: [
        { label: 'Optician Dashboard', to: '/optician-center/dashboard' },
        { label: 'Glass Patients', to: '/optician-center/glass-patients' },
        { label: 'Dispensing Requests', to: '/optician-center/dispensing-requests' },
        { label: 'Lens Stock', to: '/optician-center/lens-stock' },
        { label: 'Patients Sent', to: '/optician-center/patients-sent' },
        { label: 'Clinical Notes', to: '/optician-center/clinical-notes' },
        { label: 'Reports', to: '/optician-center/reports' },
      ],
    },
    {
      key: 'medicine',
      label: 'Medicine Center',
      icon: <MedicineIcon />,
      show: user?.privileges?.medicine_center,
      items: [
        { label: 'Medicine Dashboard', to: '/medicine-center/dashboard' },
        { label: 'Medicines', to: '/medicine-center/medicines' },
        { label: 'Add Medicine', to: '/medicine-center/add-medicine' },
        { label: 'Medicine Alerts', to: '/medicine-center/medicine-alerts' },
        { label: 'Medicine Taking', to: '/medicine-center/medicine-taking' },
        { label: 'Dispensing Requests', to: '/medicine-center/dispensing-requests' },
        { label: 'Reports', to: '/medicine-center/reports' },
      ],
    },
    {
      key: 'procedure',
      label: 'Procedure Room',
      icon: <ProcedureIcon />,
      show: user?.privileges?.procedure_room,
      items: [
        { label: 'Procedure Dashboard', to: '/procedure-room/dashboard' },
        { label: 'Procedure Requests', to: '/procedure-room/procedure-requests' },
        { label: 'Reports', to: '/procedure-room/reports' },
      ],
    },
    {
      key: 'inventory',
      label: 'Stock',
      icon: <InventoryIcon />,
      show: user?.privileges?.inventory_management,
      items: [
        { label: 'Stock Dashboard', to: '/inventory-management/dashboard' },
        { label: 'Stock Alerts', to: '/inventory-management/stock-alerts' },
        { label: 'Stocktaking', to: '/inventory-management/stocktaking' },
        { label: 'Reports', to: '/inventory-management/reports' },
      ],
    },
    {
      key: 'financial',
      label: 'Financial',
      icon: <PaymentIcon />,
      show: user?.privileges?.financial_management,
      items: [
        { label: 'Financial Dashboard', to: '/financial-management/dashboard' },
        { label: 'Expenses', to: '/financial-management/expenses' },
        { label: 'Reports', to: '/financial-management/reports' },
      ],
    },
    {
      key: 'patient-records',
      label: 'Patient Records',
      icon: <UserIcon />,
      show: true,
      items: [
        { label: 'All Patients', to: '/reception/patients' },
        { label: 'Patient File', to: '/patient-records/patient-file' },
        { label: 'Patient Attachments', to: '/patient-records/patient-attachments' },
        { label: 'Payment History', to: '/patient-records/payment-history' },
      ],
    },
    {
      key: 'settings',
      label: 'Settings',
      icon: <SettingsIcon />,
      show: true,
      items: [
        { label: 'User Management', to: '/user-management' },
        { label: 'Appointment Requests', to: '/user-management/appointment-requests' },
        { label: 'Settings', to: '/settings' },
      ],
    },
  ];

  // Profile chip and account card (same design as the Skulify top bar).
  const userInitial = (() => {
    // Skip titles like "Opt." or "Dr." so the letter is the person's own.
    const words = String(userData?.full_name || "")
      .replace(/\([^)]*\)/g, " ")
      .split(/\s+/)
      .filter((w) => w && !w.endsWith("."));
    return (words[0]?.[0] || "?").toUpperCase();
  })();
  const canOpenSettings =
    canManageClinics(userData) || isAdmin(userData) || hasPrivilege(userData, "settings");
  const avatarSx = (size, fontSize) => ({
    display: "grid",
    placeItems: "center",
    width: size,
    height: size,
    flexShrink: 0,
    borderRadius: "50%",
    color: "#fff",
    bgcolor: "#2196F3",
    fontSize,
    fontWeight: 700,
  });
  const accountSectionSx = {
    px: 1.5,
    pt: 1.1,
    pb: 0.75,
    color: "text.secondary",
    fontSize: 11,
    fontWeight: 700,
    letterSpacing: "0.08em",
    textTransform: "uppercase",
  };
  const accountItemSx = {
    display: "flex",
    alignItems: "center",
    gap: 1.25,
    width: "100%",
    px: 1.5,
    py: 1.25,
    border: 0,
    borderRadius: "12px",
    color: "text.primary",
    bgcolor: "transparent",
    fontFamily: "inherit",
    fontSize: 14,
    fontWeight: 500,
    textAlign: "left",
    cursor: "pointer",
    transition: "background-color 150ms ease",
    "&:hover": { bgcolor: "action.hover" },
    "& svg": { fontSize: 18, color: "text.secondary" },
  };

  return (
    <React.Fragment>
      {user ? (
        <React.Fragment>
          <ThemeProvider theme={darkTheme}>
            <AppBar
              position="fixed"
              variant="elevation"
              elevation={1}
              sx={{
                zIndex: theme.zIndex.drawer + 1,
                bgcolor: theme.palette.primary.main,
                color: theme.palette.primary.contrastText,
              }}
            >
              <Toolbar>
                <Tooltip title="Toggle menu">
                  <IconButton
                    edge="start"
                    color="inherit"
                    sx={{ color: "inherit" }}
                    onClick={toggleDrawer}
                  >
                    <MenuIcon />
                  </IconButton>
                </Tooltip>

                {/*<Box*/}
                {/*component="img"*/}
                {/*src={logo}*/}
                {/*alt="Logo"*/}
                {/*width={32}*/}
                {/*height={32}*/}
                {/*ml={2}*/}
                {/*/>*/}

                <Typography
                  variant="h5"
                  fontWeight="bold"
                  ml={1}
                  sx={{ color: "inherit" }}
                >
                  EYE
                  <Typography
                    component="span"
                    sx={{ color: theme.palette.secondary.main }}
                    variant="h5"
                    fontWeight="bold"
                  >
                    CARE
                  </Typography>
                </Typography>

                <HeaderClock sx={{ ml: 2.5, display: { xs: "none", lg: "flex" } }} />

                <Box sx={{ flexGrow: 1 }} />

                <ClinicSwitcher user={userData} />


                {userData && userData.privileges && userData.privileges.dashboard &&
                  location.pathname.indexOf("/dashboard") === 0 ? (
                  <Chip
                    variant="outlined"
                    sx={{ mr: { xs: 1, sm: 1, md: 2 } }}
                    color="primary"
                    label={
                      <Typography
                        variant="body2"
                        color="primary.contrastText"
                      >
                        {`SMS Balance: ${numberFormat(smsBalance)}`}
                      </Typography>
                    }
                  />
                ) : null}

                {/* Profile chip: initial, name, arrow. Opens the account card. */}
                <Box
                  component="button"
                  type="button"
                  onClick={handleAccountMenuOpen}
                  aria-haspopup="menu"
                  aria-expanded={isAccountMenuOpen}
                  aria-label="Account menu"
                  sx={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 1.1,
                    p: "4px 10px 4px 4px",
                    border: "1px solid rgba(255, 255, 255, 0.12)",
                    borderRadius: 999,
                    color: "#fff",
                    bgcolor: "rgba(255, 255, 255, 0.08)",
                    cursor: "pointer",
                    fontFamily: "inherit",
                    transition: "background-color 160ms ease",
                    "&:hover": { bgcolor: "rgba(255, 255, 255, 0.14)" },
                  }}
                >
                  <Box component="span" sx={avatarSx(30, 12)}>
                    {userInitial}
                  </Box>
                  <Box
                    component="span"
                    sx={{
                      display: { xs: "none", sm: "block" },
                      maxWidth: 130,
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                      fontSize: 13,
                      fontWeight: 600,
                    }}
                  >
                    {shortName(userData.full_name)}
                  </Box>
                  <ChevronDownIcon sx={{ fontSize: 16, opacity: 0.7 }} />
                </Box>
              </Toolbar>
              <Divider />
            </AppBar>
          </ThemeProvider>

          {/* Drawer for small screens */}
          {breakpointDownMedium ? (
            <Drawer
              container={() => window.document.body}
              variant="temporary"
              open={isDrawerOpen}
              ModalProps={{
                keepMounted: true,
                disableScrollLock: true,
              }}
              sx={{
                "& .MuiDrawer-paper": {
                  boxSizing: "border-box",
                  width: drawerWidth,
                },
              }}
              onClose={toggleDrawer}
            >
              <Toolbar />
              <Menu
                drawerOpen={isDrawerOpen}
                setDrawerOpen={setIsDrawerOpen}
                user={userData}
              />
            </Drawer>
          ) : null}
          {/*****/}

          <Box sx={{ display: "flex" }}>
            {/* Drawer for large screens */}
            {breakpointUpMedium ? (
              <Drawer
                variant="permanent"
                ModalProps={{ disableScrollLock: true }}
                sx={{
                  width: drawerWidth,
                  flexShrink: 0,
                  ...(isDrawerOpen && {
                    ...drawerOpenedMixin(theme),
                    "& .MuiDrawer-paper": drawerOpenedMixin(theme),
                  }),
                  ...(!isDrawerOpen && {
                    ...drawerClosedMixin(theme),
                    "& .MuiDrawer-paper": drawerClosedMixin(theme),
                  }),
                }}
              >
                <Toolbar />
                <Menu
                  drawerOpen={isDrawerOpen}
                  user={userData}
                />
              </Drawer>
            ) : null}
            {/*****/}

            <Box
              component="main"
              sx={{
                flexGrow: 1,
                minHeight: "100vh",
                overflowX: "auto", // Horizontal when needed
                overflowY: "scroll", // Vertical always visible
                display: "flex",
                flexDirection: "column",
                bgcolor: "background.default",
                '&::-webkit-scrollbar': {
                  width: '10px',
                  height: '10px',
                },
                '&::-webkit-scrollbar-track': {
                  background: 'rgba(0,0,0,0.05)',
                },
                '&::-webkit-scrollbar-thumb': {
                  background: '#888',
                  borderRadius: '4px',
                },
                '&::-webkit-scrollbar-thumb:hover': {
                  background: '#555',
                },
              }}
            >
              <Toolbar />
              <Box flexGrow={1}>
                <Outlet />
              </Box>
            </Box>
          </Box>

          <Popover
            anchorEl={anchorEl}
            open={isAccountMenuOpen}
            onClose={handleAccountMenuClose}
            anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
            transformOrigin={{ vertical: "top", horizontal: "right" }}
            slotProps={{
              paper: {
                sx: {
                  mt: 1.25,
                  width: 260,
                  p: 1,
                  borderRadius: "18px",
                  border: "1px solid #dae2ed",
                  boxShadow: "0px 8px 24px 0px rgba(140, 149, 159, 0.16)",
                },
              },
            }}
          >
            {/* Who is signed in */}
            <Stack direction="row" alignItems="center" spacing={1.5} sx={{ p: 1.5, mb: 0.75, borderBottom: "1px solid #dae2ed" }}>
              <Box component="span" sx={avatarSx(38, 13)}>
                {userInitial}
              </Box>
              <Box sx={{ minWidth: 0 }}>
                <Typography noWrap sx={{ fontSize: 14, fontWeight: 600, color: "text.primary" }}>
                  {shortName(userData.full_name)}
                </Typography>
                <Typography noWrap sx={{ fontSize: 12, color: "text.secondary" }}>
                  {userData.username}
                  {userData.job_title?.name ? ` · ${userData.job_title.name}` : ""}
                </Typography>
              </Box>
            </Stack>

            <Typography sx={accountSectionSx}>Current workspace</Typography>
            <Stack direction="row" alignItems="center" spacing={1.25} sx={{ px: 1.5, pb: 1, color: "text.primary" }}>
              <ClinicIcon sx={{ fontSize: 18, color: "primary.main" }} />
              <Typography noWrap sx={{ fontSize: 14, fontWeight: 500 }}>
                {userData.clinic?.name || window.APP_NAME}
              </Typography>
            </Stack>

            <Box sx={{ height: "1px", mx: 0.75, my: 1, bgcolor: "#dae2ed" }} />

            <Box
              component="button"
              type="button"
              sx={accountItemSx}
              onClick={() => {
                handleAccountMenuClose();
                openChangePasswordModal();
              }}
            >
              <LockIcon /> Change Password
            </Box>
            {canOpenSettings ? (
              <Box
                component="button"
                type="button"
                sx={accountItemSx}
                onClick={() => {
                  handleAccountMenuClose();
                  navigate("/settings/clinic-details");
                }}
              >
                <SettingsIcon /> Settings
              </Box>
            ) : null}

            <Box sx={{ height: "1px", mx: 0.75, my: 1, bgcolor: "#dae2ed" }} />

            <Box
              component="button"
              type="button"
              sx={{ ...accountItemSx, color: "error.main", "& svg": { fontSize: 18 } }}
              onClick={() => {
                handleAccountMenuClose();
                handleLogout();
              }}
            >
              <LogoutIcon /> Logout
            </Box>
          </Popover>
        </React.Fragment>
      ) : null}

      <Modal ref={modalRef} />
      {loading || (hasToken && !userData && !error) ? <SystemPreloader /> : null}
    </React.Fragment>
  );
};

export default Default;
