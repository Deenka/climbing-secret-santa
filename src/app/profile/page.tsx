import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { ProfileForm } from "@/components/ProfileForm";
import { getUser } from "@/lib/auth/server";
import { fetchProfile } from "@/lib/db";
import { safeNext } from "@/lib/paths";

export const metadata: Metadata = { title: "Your profile" };

export default function ProfilePage({ searchParams }: PageProps<"/profile">) {
  return (
    <div className="mx-auto max-w-md">
      <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-fill/60" />}>
        <Profile searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Profile({ searchParams }: { searchParams: PageProps<"/profile">["searchParams"] }) {
  const user = await getUser();
  if (!user) redirect("/auth/sign-in?next=/profile");
  const [profile, { next }] = await Promise.all([fetchProfile(user.id), searchParams]);

  return (
    <>
      <h1 className="font-festive text-4xl font-bold">{profile ? "Your profile" : "One more thing"}</h1>
      <p className="mt-1 text-dim">
        {profile
          ? "Your Secret Santa sees your name, Instagram handle and wishlist."
          : "Add your Instagram handle so your Secret Santa knows who you are."}
      </p>
      <div className="mt-6">
        <ProfileForm profile={profile} defaultName={user.name} next={safeNext(next)} />
      </div>
    </>
  );
}
