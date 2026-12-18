import React from "react";
import { Navigate, Route, Routes } from "react-router-dom";

import ItemManagementRoutes from "./item-management/ItemManagementRoutes";
import PaymentModes from "./payment-modes/PaymentModes";
import PaymentChannels from "./payment-channels/PaymentChannels";
import Diseases from "./diseases/Diseases";
import ExpenseCategories from "./expense-categories/ExpenseCategories";
import Departments from "./departments/Departments";
import JobTitles from "./job-titles/JobTitles";
import Occupations from "./occupations/Occupations";
import Preferences from "./Preferences";
import { canManageClinics } from "../../helpers/activeClinic";
import PerformanceTargets from "./performance-targets/PerformanceTargets";

const SettingsRoutes = () => {
  return (
    <Routes>
      <Route
        path="/item-management/*"
        element={<ItemManagementRoutes />}
      />
      <Route
        path="/payment-modes"
        element={<PaymentModes />}
      />
      <Route
        path="/payment-channels"
        element={<PaymentChannels />}
      />
      <Route
        path="/diseases"
        element={<Diseases />}
      />
      <Route
        path="/expense-categories"
        element={<ExpenseCategories />}
      />
      <Route
        path="/departments"
        element={<Departments />}
      />
      <Route
        path="/job-titles"
        element={<JobTitles />}
      />
      <Route
        path="/occupations"
        element={<Occupations />}
      />
      {/* Clinics are managed from Director > My Clinics; old links go there. */}
      <Route
        path="/clinic-details"
        element={<Navigate to={canManageClinics(window.user) ? "/director/clinics" : "/settings/preferences"} replace />}
      />
      <Route
        path="/preferences"
        element={<Preferences />}
      />
      <Route
        path="/clinics"
        element={<Navigate to={canManageClinics(window.user) ? "/director/clinics" : "/settings/preferences"} replace />}
      />
      <Route
        path="/performance-targets"
        element={<PerformanceTargets />}
      />
    </Routes>
  );
};

export default SettingsRoutes;
