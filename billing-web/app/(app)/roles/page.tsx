import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth/nextauth";
import { redirect } from "next/navigation";
import { hasPermission } from "@/lib/permissions";
import { getRoles } from "@/lib/actions/roles";
import RolesClient from "./RolesClient";
import { PageHeader } from "@/components/ui/PageHeader";
import { EmptyState } from "@/components/ui/EmptyState";
import { Lock } from "lucide-react";

export default async function RolesPage() {
  const session = await getServerSession(authOptions);
  
  if (!session) {
    redirect('/auth/login');
  }

  const authorized = await hasPermission('MANAGE_USERS');
  
  if (!authorized) {
    return (
      <EmptyState
        icon={<Lock className="h-5 w-5" />}
        title="You don't have access to roles"
        description="Ask someone with the “Manage team & settings” permission to change what each role can do."
      />
    );
  }

  const roles = await getRoles();

  return (
    <div className="mx-auto max-w-7xl">
      <PageHeader
        title="Roles & access"
        description="Decide what each role can see and do. Changes reach signed-in team members within a minute."
      />
      <RolesClient initialRoles={roles} />
    </div>
  );
}
