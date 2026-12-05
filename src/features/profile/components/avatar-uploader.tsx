"use client";

import { useRef, useState } from "react";
import { Camera, Loader2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/user-avatar";

import { AVATAR_EXTENSIONS } from "../constants";
import { useUpdateMyAvatar } from "../queries";
import {
  AvatarUploadError,
  prepareAvatar,
  uploadAvatarToImageKit,
  validateAvatar,
} from "../upload";

type Props = { profileId: string; name: string; avatarUrl: string | null };

export function AvatarUploader({ profileId, name, avatarUrl }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const updateAvatar = useUpdateMyAvatar();

  const onFile = async (file: File) => {
    try {
      validateAvatar(file);
    } catch (error) {
      toast.error(
        error instanceof AvatarUploadError ? error.message : "Foto inválida",
      );
      return;
    }

    setUploading(true);
    try {
      const prepared = await prepareAvatar(file);
      const fileId = await uploadAvatarToImageKit(prepared, profileId);
      const result = await updateAvatar.mutateAsync({
        imagekit_file_id: fileId,
      });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success("Foto actualizada");
    } catch (error) {
      toast.error(
        error instanceof AvatarUploadError
          ? error.message
          : "No se pudo subir la foto.",
      );
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <div className="flex items-center gap-4">
      <UserAvatar name={name} src={avatarUrl} className="size-20 text-2xl" />
      <div className="flex flex-col gap-2">
        <input
          ref={inputRef}
          type="file"
          hidden
          data-testid="avatar-input"
          accept={AVATAR_EXTENSIONS.map((e) => `.${e}`).join(",")}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void onFile(file);
          }}
        />
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={uploading}
          onClick={() => inputRef.current?.click()}
        >
          {uploading ? <Loader2 className="animate-spin" /> : <Camera />}
          {uploading ? "Subiendo..." : "Cambiar foto"}
        </Button>
        <p className="text-sm text-muted-foreground">
          JPG, PNG o WebP. Máximo 2 MB.
        </p>
      </div>
    </div>
  );
}
