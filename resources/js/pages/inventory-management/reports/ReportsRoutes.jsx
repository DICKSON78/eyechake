import React from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import ItemBalance from "./ItemBalance";
import ItemQuantityDispensed from "./ItemQuantityDispensed";

const ReportsRoutes = () => {
  return (
    <Routes>
      {/* Stock Management Reports */}
      <Route
        path="/stock-management/item-balance"
        element={<ItemBalance />}
      />
      <Route
        path="/stock-management/item-quantity-dispensed"
        element={<ItemQuantityDispensed />}
      />
      
      {/* Stock Alerts has one page, in the main Stock Management menu. */}
      <Route
        path="/stock-alerts"
        element={<Navigate to="/inventory-management/stock-alerts" replace />}
      />
      
      {/* Legacy routes for backward compatibility */}
      <Route
        path="/item-balance"
        element={<ItemBalance />}
      />
      <Route
        path="/item-quantity-dispensed"
        element={<ItemQuantityDispensed />}
      />
    </Routes>
  );
};

export default ReportsRoutes;
