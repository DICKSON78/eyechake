import React from "react";
import { Route, Routes, Navigate } from "react-router-dom";
import Dashboard from "./dashboard/Dashboard";
import EmployeePerformance from "./employee-performance/EmployeePerformance";
import ClinicsOverview from "./clinics/ClinicsOverview";
import BranchPerformance from "./branch-performance/BranchPerformance";
import FinancialAudit from "./financial-audit/FinancialAudit";
import { canManageClinics } from "../../helpers/activeClinic";
import ReportsRoutes from "./reports/ReportsRoutes";

const DirectorRoutes = () => {
  return (
    <Routes>
      {/* <Route
        path="dashboard"
        element={<Dashboard />}
      /> */}
      <Route
        path="clinics"
        element={
          canManageClinics(window.user) ? (
            <ClinicsOverview />
          ) : (
            <Navigate to="/director/employee-performance" />
          )
        }
      />
      <Route
        path="branch-performance"
        element={
          canManageClinics(window.user) ? (
            <BranchPerformance />
          ) : (
            <Navigate to="/director/employee-performance" />
          )
        }
      />
      <Route
        path="review-list"
        element={
          canManageClinics(window.user) ? (
            <FinancialAudit />
          ) : (
            <Navigate to="/director/employee-performance" />
          )
        }
      />
      <Route
        path="employee-performance"
        element={<EmployeePerformance />}
      />
      {/* <Route
        path="reports/*"
        element={<ReportsRoutes />}
      /> */}
      <Route
        path=""
        element={<Navigate to="employee-performance" />}
      />
    </Routes>
  );
};

export default DirectorRoutes;

