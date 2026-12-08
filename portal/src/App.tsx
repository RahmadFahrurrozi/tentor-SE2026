import { Routes, Route, Navigate } from "react-router-dom";
import LoginPage from "./pages/Login-page";
import UsersPage from "./pages/User";
import DataUploadPage from "./pages/DataUpload";
import UnauthorizedPage from "./pages/Unauthorized-page";
import { NotFoundPage } from "./pages/404-page-not-found";
import TermsOfServicePage from "./pages/TermsOfServicePage";
import PrivacyPolicyPage from "./pages/PrivacyPolicyPage";
import DocumentationPage from "./pages/DocumentationPage";
import SearchPage from "./pages/SearchPage";
import { AuthGuard } from "@/features/auth/components/auth-guard";
import MapDashboard from "./pages/MapDashboard";

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/login" replace />} />
      <Route path="/login" element={<LoginPage />} />

      {/* Admin Only Routes */}
      <Route element={<AuthGuard allowedRoles={["admin"]} />}>
        <Route path="/users" element={<UsersPage />} />
        <Route path="/upload" element={<DataUploadPage />} />
      </Route>

      {/* Protected Dashboard & Documentation Route */}
      <Route
        element={
          <AuthGuard allowedRoles={["admin", "ppl", "pml", "pengolahan"]} />
        }
      >
        <Route path="/dashboard" element={<MapDashboard />} />
        <Route path="/search" element={<SearchPage />} />
        <Route path="/documentation" element={<DocumentationPage />} />
      </Route>

      <Route path="/unauthorized" element={<UnauthorizedPage />} />
      <Route path="/terms-of-service" element={<TermsOfServicePage />} />
      <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
