import { DashboardLayout } from "@/components/ui/dashboard-layout";
import { LogoutButton } from "@/features/auth/logout-button";

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <DashboardLayout actions={<LogoutButton />}>{children}</DashboardLayout>
  );
}
