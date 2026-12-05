"use client";

import { Skeleton } from "@/components/ui/skeleton";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

import { useMyProfile } from "../queries";
import { AvatarUploader } from "./avatar-uploader";
import { ProfileForm } from "./profile-form";
import { WorkingHoursEditor } from "./working-hours-editor";

export function ProfileView() {
  const { data, isPending, isError, error } = useMyProfile();

  if (isPending) {
    return (
      <div className="flex flex-col gap-4" aria-busy="true">
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }
  if (isError) {
    return (
      <p role="alert" className="text-sm text-destructive">
        {error.message}
      </p>
    );
  }

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle>Foto de perfil</CardTitle>
        </CardHeader>
        <CardContent>
          <AvatarUploader
            profileId={data.id}
            name={data.full_name}
            avatarUrl={data.avatar_url}
          />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Mis datos</CardTitle>
        </CardHeader>
        <CardContent>
          <ProfileForm
            // Remount when the saved values change so defaults stay in sync.
            key={`${data.first_name}|${data.last_name}|${data.phone ?? ""}`}
            email={data.email}
            defaults={{
              first_name: data.first_name,
              last_name: data.last_name,
              phone: data.phone ?? "",
            }}
          />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Horario de trabajo</CardTitle>
          <CardDescription>
            Franjas de atención por día de la semana. La agenda sombrea lo que
            queda fuera de este horario.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <WorkingHoursEditor initial={data.working_hours} />
        </CardContent>
      </Card>
    </div>
  );
}
