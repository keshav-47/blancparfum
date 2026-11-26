import { Navigate, Outlet } from "react-router-dom";
import { useAppSelector } from "@/store/hooks";
import { PageSkeleton } from "@/components/skeletons/PageSkeletons";

const AdminGuard = () => {
  const { isAuthenticated, sessionChecked, user } = useAppSelector((s) => s.auth);

  // A remembered admin gets in at once; the server still decides what they may see.
  if (isAuthenticated && user?.role === "ADMIN") return <Outlet />;

  // Anyone else is only sent away once the session check has answered, because
  // what the browser remembers about them may be out of date.
  if (!sessionChecked) return <PageSkeleton />;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return <Navigate to="/" replace />;
};

export default AdminGuard;
