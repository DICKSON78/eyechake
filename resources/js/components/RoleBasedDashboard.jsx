import React, { lazy, Suspense } from "react";
import SystemPreloader from "./SystemPreloader";
import { Navigate } from "react-router-dom";
import { useNotificationContext } from "../contexts/NotificationContext";

// Import all dashboard components
const MainDashboard = lazy(() => import("../pages/dashboard/Dashboard"));
const DirectorDashboard = lazy(() => import("../pages/director/dashboard/Dashboard"));
const ReceptionDashboard = lazy(() => import("../pages/reception/dashboard/Dashboard"));
const CashierDashboard = lazy(() => import("../pages/payment-center/dashboard/Dashboard"));
const ConsultationRoomDashboard = lazy(() => import("../pages/consultation-room/dashboard/Dashboard"));
const SalesTableDashboard = lazy(() => import("../pages/sales-management/dashboard/Dashboard"));
const PharmacyDashboard = lazy(() => import("../pages/medicine-center/dashboard/Dashboard"));
const WorkshopDashboard = lazy(() => import("../pages/optician-center/dashboard/Dashboard"));
const StockManagementDashboard = lazy(() => import("../pages/inventory-management/dashboard/Dashboard"));
const FinancialManagementDashboard = lazy(() => import("../pages/financial-management/dashboard/Dashboard"));
const EmployeeManagementDashboard = lazy(() => import("../pages/user-management/dashboard/Dashboard"));
const DispensingDashboard = lazy(() => import("../pages/dispensing/dashboard/Dashboard"));
const ProcedureRoomDashboard = lazy(() => import("../pages/procedure-room/dashboard/Dashboard"));
const OtherDispensingDashboard = lazy(() => import("../pages/other-dispensing/dashboard/Dashboard"));
const SalesCenterDashboard = lazy(() => import("../pages/sales-center/dashboard/Dashboard"));

const RoleBasedDashboard = ({ user, setSmsBalance }) => {
  const { notifications } = useNotificationContext();

  if (!user) {
    // Signed in but the user is still loading (e.g. right after login):
    // wait for it, the layout shows the preloader meanwhile. Sending to
    // /login here made login bounce dashboard -> login -> dashboard.
    if (localStorage.getItem("token")) {
      return null;
    }
    return <Navigate to="/login" replace />;
  }

  const role = (user.role || "").toString().trim().toLowerCase();

  // Role-based dashboard routing
  const getDashboardComponent = () => {
    switch (role) {
      case "admin":
        return <MainDashboard setSmsBalance={setSmsBalance} notifications={notifications} />;

      case "director":
        return <DirectorDashboard setSmsBalance={setSmsBalance} notifications={notifications} />;

      case "receptionist":
        return <ReceptionDashboard setSmsBalance={setSmsBalance} notifications={notifications} />;

      case "cashier":
        return <CashierDashboard setSmsBalance={setSmsBalance} notifications={notifications} />;

      case "doctor":
      case "optometrist":
        return <ConsultationRoomDashboard setSmsBalance={setSmsBalance} notifications={notifications} />;

      case "sales manager":
      case "sales":
        return <SalesTableDashboard setSmsBalance={setSmsBalance} notifications={notifications} />;

      case "pharmacist":
        return <PharmacyDashboard setSmsBalance={setSmsBalance} notifications={notifications} />;

      case "optician":
      case "workshop":
        return <WorkshopDashboard setSmsBalance={setSmsBalance} notifications={notifications} />;

      case "storekeeper":
      case "inventory":
        return <StockManagementDashboard setSmsBalance={setSmsBalance} notifications={notifications} />;

      case "accountant":
      case "finance":
        return <FinancialManagementDashboard setSmsBalance={setSmsBalance} notifications={notifications} />;

      case "marketing officer":
        return <DirectorDashboard setSmsBalance={setSmsBalance} notifications={notifications} />;

      case "hr":
      case "employee management":
        return <EmployeeManagementDashboard setSmsBalance={setSmsBalance} notifications={notifications} />;

      case "dispensing":
        return <DispensingDashboard setSmsBalance={setSmsBalance} notifications={notifications} />;

      case "procedure room":
        return <ProcedureRoomDashboard setSmsBalance={setSmsBalance} notifications={notifications} />;

      case "other dispensing":
        return <OtherDispensingDashboard setSmsBalance={setSmsBalance} notifications={notifications} />;

      default:
        // Default to director dashboard for unknown roles
        return <DirectorDashboard setSmsBalance={setSmsBalance} notifications={notifications} />;
    }
  };

  // Each dashboard is loaded only when its role opens it.
  return (
    <Suspense fallback={<SystemPreloader fullScreen={false} />}>
      {getDashboardComponent()}
    </Suspense>
  );
};

export default RoleBasedDashboard;
