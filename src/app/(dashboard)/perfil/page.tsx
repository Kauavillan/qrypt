import type { Metadata } from "next";
import { Suspense } from "react";
import { ProfileForm } from "@/features/auth/profile-form";
import { getProfile, requireSession } from "@/server/modules/iam";
import { config } from "@/server/shared/config";

export const metadata: Metadata = { title: "Perfil | QRypt" };

export default function ProfilePage() {
  // A sessão só é conhecida no pedido, fora da parte pré-renderizada.
  return (
    <Suspense fallback={<p className="text-muted">Carregando…</p>}>
      <Profile />
    </Suspense>
  );
}

async function Profile() {
  const { userId } = await requireSession();
  const profile = await getProfile(userId);

  return (
    <>
      <h1 className="text-3xl font-semibold">Perfil</h1>
      {/* Recomeça se o nome gravado mudou enquanto a página estava escondida. */}
      <ProfileForm
        key={profile.displayName}
        displayName={profile.displayName}
        email={profile.email}
        nameMaxLength={config.account.displayNameMaxLength}
      />
    </>
  );
}
