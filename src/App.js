import React, { Suspense, lazy, useEffect } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import Layout from "./components/Layout";
import PageAnimation from "./components/PageAnimation";
import { PageLoader } from "./components/LoadingFallback";
import { useAppDispatch, useAppSelector } from "./store/hooks";
import { useApp } from "./context/AppContext";
import { getProfile } from "./store/slices/authSlice";

const LoginView = lazy(() => import("./modules/auth/LoginView"));
const DashboardView = lazy(() => import("./modules/dashboard/DashboardView"));
const VisualizerView = lazy(() => import("./modules/visualizer/VisualizerView"));
const RoomCanvasView = lazy(() => import("./modules/visualizer/RoomCanvasViewCommercial"));
const CatalogView = lazy(() => import("./modules/catalog/CatalogView"));
const ProjectsView = lazy(() => import("./modules/projects/ProjectsView"));
const AdminView = lazy(() => import("./modules/admin/AdminView"));
const SettingsView = lazy(() => import("./modules/settings/SettingsView"));
const HomeView = lazy(() => import("./modules/marketing/HomeView"));
const FeaturesView = lazy(() => import("./modules/marketing/FeaturesView"));
const DemoView = lazy(() => import("./modules/marketing/DemoView"));
const ContactView = lazy(() => import("./modules/marketing/ContactView"));

function App() {
  const dispatch = useAppDispatch();
  const { user: contextUser, isGuestSessionValid } = useApp();
  const { user, token, isAuthenticated: reduxAuth } = useAppSelector((state) => ({
    user: state.auth.user,
    token: state.auth.token,
    isAuthenticated: state.auth.isAuthenticated,
  }));

  // Token-based: allow guest (no token) or logged-in user
  const isGuest = contextUser?.role === "guest" && isGuestSessionValid?.();
  const isAuthenticated = reduxAuth || isGuest;

  // Rehydrate: when token exists, load profile so user is set
  useEffect(() => {
    if (token && !user) {
      dispatch(getProfile());
    }
  }, [token, user, dispatch]);

  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
        <Route path="/" element={<PageAnimation><HomeView /></PageAnimation>} />
        <Route path="/features" element={<PageAnimation><FeaturesView /></PageAnimation>} />
        <Route path="/demo" element={<PageAnimation><DemoView /></PageAnimation>} />
        <Route path="/contact" element={<PageAnimation><ContactView /></PageAnimation>} />
        <Route path="/login" element={<PageAnimation><LoginView /></PageAnimation>} />

        <Route element={isAuthenticated ? <Layout /> : <Navigate to="/login" replace />}>
          <Route path="/dashboard" element={<PageAnimation><DashboardView /></PageAnimation>} />
          <Route path="/visualizer" element={<PageAnimation><VisualizerView /></PageAnimation>} />
          <Route path="/room-canvas" element={<PageAnimation><RoomCanvasView /></PageAnimation>} />
          {user?.role === "superAdmin" && (
            <>
              <Route path="/admin" element={<PageAnimation><AdminView /></PageAnimation>} />
              <Route path="/settings" element={<PageAnimation><SettingsView /></PageAnimation>} />
            </>
          )}
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}

export default App;
