import React, { useMemo, useState, useEffect, lazy, Suspense } from "react";
import {
  BrowserRouter as Router,
  Navigate,
  Route,
  Routes,
} from "react-router-dom";
import CssBaseline from "@mui/material/CssBaseline";
import GlobalStyles from "@mui/material/GlobalStyles";
import { ThemeProvider } from "@mui/material/styles";
import { ToastContextProvider } from "../contexts/ToastContext";
import { FilterProvider } from "../contexts/FilterContext";
import { NotificationProvider } from "../contexts/NotificationContext";
import ErrorBoundary from "./ErrorBoundary";
import lightTheme from "../themes/light";
import darkTheme from "../themes/dark";
import navigationFix from "../utils/navigationFix";

import AuthLayout from "../layouts/Auth";
import SystemPreloader from "./SystemPreloader";
import DefaultLayout from "../layouts/Default";
import Login from "../pages/auth/Login";
import RoleBasedDashboard from "./RoleBasedDashboard";
const SalesExpenses = lazy(() => import("../pages/dashboard/sales-expenses/SalesExpenses"));
const PatientRegistration = lazy(() => import("../pages/dashboard/patient-registration/PatientRegistration"));

// Lazy-load route modules to reduce initial bundle size
const ReceptionRoutes = lazy(() => import("../pages/reception/ReceptionRoutes"));
const PaymentCenterRoutes = lazy(() => import("../pages/payment-center/PaymentCenterRoutes"));
const ConsultationRoomRoutes = lazy(() => import("../pages/consultation-room/ConsultationRoomRoutes"));
const SalesCenterRoutes = lazy(() => import("../pages/sales-center/SalesCenterRoutes"));
const SalesManagementRoutes = lazy(() => import("../pages/sales-management/SalesManagementRoutes"));
const OpticianCenterRoutes = lazy(() => import("../pages/optician-center/OpticianCenterRoutes"));
const MedicineCenterRoutes = lazy(() => import("../pages/medicine-center/MedicineCenterRoutes"));
const ProcedureRoomRoutes = lazy(() => import("../pages/procedure-room/ProcedureRoomRoutes"));
const OtherDispensingRoutes = lazy(() => import("../pages/other-dispensing/OtherDispensingRoutes"));
const DispensingMainRoutes = lazy(() => import("../pages/dispensing/DispensingMainRoutes"));
const InventoryManagementRoutes = lazy(() => import("../pages/inventory-management/InventoryManagementRoutes"));
const FinancialManagementRoutes = lazy(() => import("../pages/financial-management/FinancialManagementRoutes"));
const MarketingRoutes = lazy(() => import("../pages/marketing/MarketingRoutes"));
const UserManagementRoutes = lazy(() => import("../pages/user-management/UserManagementRoutes"));
const DirectorRoutes = lazy(() => import("../pages/director/DirectorRoutes"));
const SettingsRoutes = lazy(() => import("../pages/settings/SettingsRoutes"));
const OfficeCalendarRoutes = lazy(() => import("../pages/office-calendar/OfficeCalendarRoutes"));
const PatientRecordsRoutes = lazy(() => import("../pages/patient-records/PatientRecordsRoutes"));
const ExternalLinksRoutes = lazy(() => import("../pages/external-links/ExternalLinksRoutes"));
const CRMReportsRoutes = lazy(() => import("../pages/crm-reports/CRMReportsRoutes"));
const OptometryReportsRoutes = lazy(() => import("../pages/optometry-reports/OptometryReportsRoutes"));
const SalesReportsRoutes = lazy(() => import("../pages/sales-reports/SalesReportsRoutes"));

// Website pages load on their own, so staff never download them.
const PublicPage = ({ children }) => (
  <Suspense fallback={<SystemPreloader />}>{children}</Suspense>
);

const Home = lazy(() => import("../Home"));
const About = lazy(() => import("../About"));
const Features = lazy(() => import("../Features"));
const Services = lazy(() => import("../Services"));
const Books = lazy(() => import("../Books"));
const Blog = lazy(() => import("../Blog"));
const BlogArticle = lazy(() => import("../BlogArticle"));
const Eyeware = lazy(() => import("../Eyeware"));
const FAQ = lazy(() => import("../FAQ"));
const Testimonials = lazy(() => import("../Testimonials"));
const InsurancePayment = lazy(() => import("../InsurancePayment"));
const Privacy = lazy(() => import("../Privacy"));
const Terms = lazy(() => import("../Terms"));
const Cookies = lazy(() => import("../Cookies"));
const Contact = lazy(() => import("../Contact"));
const Appointment = lazy(() => import("../pages/appointments/Appointment"));

const App = () => {
  console.log('App component initializing...');

  // The dark-mode switch was removed from the top bar: always light now,
  // so nobody stays stuck in a dark mode they can no longer turn off.
  const [themeMode, setThemeMode] = useState(
    (window.localStorage.removeItem("theme_mode"), "light")
  );

  const theme = useMemo(() => {
    return themeMode === "light" ? lightTheme : darkTheme;
  }, [themeMode]);

  const [user, setUser] = useState();
  const [smsBalance, setSmsBalance] = useState(0);
  const [isLoading, setIsLoading] = useState(false); // Loader removed, set to false

  // Global error handler to catch unhandled errors
  useEffect(() => {
    const handleError = (event) => {
      // Prevent default error display
      event.preventDefault();
      // Log error silently (only in console)
      if (process.env.NODE_ENV === 'development') {
        console.error('Unhandled error:', event.error);
      }
      return false;
    };

    const handleRejection = (event) => {
      // Prevent default unhandled rejection display
      event.preventDefault();
      if (process.env.NODE_ENV === 'development') {
        console.error('Unhandled promise rejection:', event.reason);
      }
      return false;
    };

    window.addEventListener('error', handleError);
    window.addEventListener('unhandledrejection', handleRejection);

    return () => {
      window.removeEventListener('error', handleError);
      window.removeEventListener('unhandledrejection', handleRejection);
    };
  }, []);

  // Navigation fixes disabled to prevent interference with React Router
  // React.useEffect(() => {
  //   console.log('🔧 Applying global navigation fixes...');
  //   navigationFix.runAllFixes();
  // }, []);

  return (
    <ThemeProvider theme={theme}>
      <ErrorBoundary>
        <ToastContextProvider>
          <FilterProvider>
            <NotificationProvider>
              <CssBaseline />
              <GlobalStyles
                styles={{
                  "*::selection": {
                    backgroundColor: theme.palette.primary.main,
                    color: "#fff",
                  },
                  html: {
                    scrollBehavior: "smooth",
                    scrollbarWidth: "auto", // Enable Firefox scrollbars
                    overflowX: "auto",
                    overflowY: "auto",
                  },
                  "html::-webkit-scrollbar": {
                    width: "10px",
                    height: "10px",
                  },
                  "html::-webkit-scrollbar-track": {
                    background: "rgba(0,0,0,0.05)",
                  },
                  "html::-webkit-scrollbar-thumb": {
                    background: "#888",
                    borderRadius: "5px",
                  },
                  "html::-webkit-scrollbar-thumb:hover": {
                    background: "#555",
                  },
                  body: {
                    overflowY: "auto",
                    overflowX: "auto",
                    scrollbarWidth: "auto", // Enable Firefox scrollbars
                  },
                  "body::-webkit-scrollbar": {
                    width: "10px",
                    height: "10px",
                  },
                  "body::-webkit-scrollbar-track": {
                    background: "rgba(0,0,0,0.05)",
                  },
                  "body::-webkit-scrollbar-thumb": {
                    background: "#888",
                    borderRadius: "5px",
                  },
                  "body::-webkit-scrollbar-thumb:hover": {
                    background: "#555",
                  },
                  // Global scrollbar styling for all elements
                  "*": {
                    scrollbarWidth: "auto",
                    scrollbarColor: "#888 rgba(0,0,0,0.05)",
                  },
                  "*::-webkit-scrollbar": {
                    width: "10px",
                    height: "10px",
                  },
                  "*::-webkit-scrollbar-track": {
                    background: "rgba(0,0,0,0.05)",
                  },
                  "*::-webkit-scrollbar-thumb": {
                    background: "#888",
                    borderRadius: "5px",
                  },
                  "*::-webkit-scrollbar-thumb:hover": {
                    background: "#555",
                  },
                  // Text justify for all paragraphs and body text
                  "p, .MuiTypography-body1, .MuiTypography-body2, .MuiTypography-paragraph": {
                    textAlign: "justify",
                    textJustify: "inter-word",
                  },
                  // Responsive text justify - only on larger screens
                  "@media (max-width: 600px)": {
                    "p, .MuiTypography-body1, .MuiTypography-body2": {
                      textAlign: "justify",
                      textJustify: "inter-word",
                      hyphens: "auto",
                      WebkitHyphens: "auto",
                      MozHyphens: "auto",
                    },
                  },
                }}
              />
              <Router
                future={{
                  v7_startTransition: true,
                  v7_relativeSplatPath: true,
                }}
              >
                <Routes>
                  {/* Public Routes */}
                  <Route path="/" element={<PublicPage><Home /></PublicPage>} />
                  <Route path="/about" element={<PublicPage><About /></PublicPage>} />
                  <Route path="/features" element={<PublicPage><Features /></PublicPage>} />
                  <Route path="/services" element={<PublicPage><Services /></PublicPage>} />
                  <Route path="/books" element={<PublicPage><Books /></PublicPage>} />
                  <Route path="/blog" element={<PublicPage><Blog /></PublicPage>} />
                  <Route path="/blog/:slug" element={<PublicPage><BlogArticle /></PublicPage>} />
                  <Route path="/gallery" element={<PublicPage><Eyeware /></PublicPage>} />
                  <Route path="/faq" element={<PublicPage><FAQ /></PublicPage>} />
                  <Route path="/testimonials" element={<PublicPage><Testimonials /></PublicPage>} />
                  <Route path="/insurance-payment" element={<PublicPage><InsurancePayment /></PublicPage>} />
                  <Route path="/privacy" element={<PublicPage><Privacy /></PublicPage>} />
                  <Route path="/terms" element={<PublicPage><Terms /></PublicPage>} />
                  <Route path="/cookies" element={<PublicPage><Cookies /></PublicPage>} />
                  <Route path="/appointment" element={<PublicPage><Appointment /></PublicPage>} />
                  <Route path="/contact" element={<PublicPage><Contact /></PublicPage>} />

                  {/* Auth Routes */}
                  <Route path="/login" element={<AuthLayout />} />
                  {/* Redirect for common mis-typed routes */}
                  <Route
                    path="/cash-collection"
                    element={<Navigate to="/financial-management/reports/cash-collection" replace />}
                  />
                  <Route
                    path="/"
                    element={
                      <DefaultLayout
                        setThemeMode={setThemeMode}
                        setUser={setUser}
                        user={user}
                        smsBalance={smsBalance}
                      />
                    }
                  >
                    <React.Fragment>
                      <Route path="dashboard" element={<RoleBasedDashboard user={user} setSmsBalance={setSmsBalance} />} />
                      <Route path="dashboard/sales-expenses" element={<Suspense fallback={<SystemPreloader fullScreen={false} />}><SalesExpenses /></Suspense>} />
                      <Route path="dashboard/patient-registration" element={<Suspense fallback={<SystemPreloader fullScreen={false} />}><PatientRegistration /></Suspense>} />
                      <Route path="reception/*" element={<Suspense fallback={<SystemPreloader fullScreen={false} />}><ReceptionRoutes /></Suspense>} />
                      <Route path="payment-center/*" element={<Suspense fallback={<SystemPreloader fullScreen={false} />}><PaymentCenterRoutes /></Suspense>} />
                      <Route path="consultation-room/*" element={<Suspense fallback={<SystemPreloader fullScreen={false} />}><ConsultationRoomRoutes /></Suspense>} />
                      <Route path="patient-records/*" element={<Suspense fallback={<SystemPreloader fullScreen={false} />}><PatientRecordsRoutes /></Suspense>} />
                      <Route path="sales-center/*" element={<Suspense fallback={<SystemPreloader fullScreen={false} />}><SalesCenterRoutes /></Suspense>} />
                      <Route path="sales-management/*" element={<Suspense fallback={<SystemPreloader fullScreen={false} />}><SalesManagementRoutes /></Suspense>} />
                      <Route path="optician-center/*" element={<Suspense fallback={<SystemPreloader fullScreen={false} />}><OpticianCenterRoutes /></Suspense>} />
                      <Route path="medicine-center/*" element={<Suspense fallback={<SystemPreloader fullScreen={false} />}><MedicineCenterRoutes /></Suspense>} />
                      <Route path="pharmacy/*" element={<Suspense fallback={<SystemPreloader fullScreen={false} />}><MedicineCenterRoutes /></Suspense>} />
                      <Route path="procedure-room/*" element={<Suspense fallback={<SystemPreloader fullScreen={false} />}><ProcedureRoomRoutes /></Suspense>} />
                      <Route
                        path="dispensing/*"
                        element={<Suspense fallback={<SystemPreloader fullScreen={false} />}><DispensingMainRoutes /></Suspense>}
                      />
                      <Route
                        path="other-dispensing/*"
                        element={<Suspense fallback={<SystemPreloader fullScreen={false} />}><OtherDispensingRoutes /></Suspense>}
                      />
                      <Route path="inventory-management/*" element={<Suspense fallback={<SystemPreloader fullScreen={false} />}><InventoryManagementRoutes /></Suspense>} />
                      <Route path="financial-management/*" element={<Suspense fallback={<SystemPreloader fullScreen={false} />}><FinancialManagementRoutes /></Suspense>} />
                      <Route path="marketing/*" element={<Suspense fallback={<SystemPreloader fullScreen={false} />}><MarketingRoutes /></Suspense>} />
                      <Route path="crm-reports/*" element={<Suspense fallback={<SystemPreloader fullScreen={false} />}><CRMReportsRoutes /></Suspense>} />
                      <Route path="optometry-reports/*" element={<Suspense fallback={<SystemPreloader fullScreen={false} />}><OptometryReportsRoutes /></Suspense>} />
                      <Route path="sales-reports/*" element={<Suspense fallback={<SystemPreloader fullScreen={false} />}><SalesReportsRoutes /></Suspense>} />
                      <Route path="user-management/*" element={<Suspense fallback={<SystemPreloader fullScreen={false} />}><UserManagementRoutes /></Suspense>} />
                      <Route path="director/*" element={<Suspense fallback={<SystemPreloader fullScreen={false} />}><DirectorRoutes /></Suspense>} />
                      <Route path="office-calendar/*" element={<Suspense fallback={<SystemPreloader fullScreen={false} />}><OfficeCalendarRoutes /></Suspense>} />
                      <Route path="external-links/*" element={<Suspense fallback={<SystemPreloader fullScreen={false} />}><ExternalLinksRoutes /></Suspense>} />
                      <Route path="settings/*" element={<Suspense fallback={<SystemPreloader fullScreen={false} />}><SettingsRoutes /></Suspense>} />
                      {/* Catch-all route for unmatched paths - redirect to dashboard */}
                      <Route
                        path="*"
                        element={<Navigate to="/dashboard" replace />}
                      />
                    </React.Fragment>
                  </Route>
                  {/* Catch-all for routes outside DefaultLayout */}
                  <Route
                    path="*"
                    element={<Navigate to="/dashboard" replace />}
                  />
                </Routes>
              </Router>
            </NotificationProvider>
          </FilterProvider>
        </ToastContextProvider>
      </ErrorBoundary>
    </ThemeProvider>
  );
};

export default App;
