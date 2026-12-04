"use client";

import { useRef, useState } from "react";
import { Loader2, Upload } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useEvolutions } from "@/features/evolutions/queries";
import { formatEvolutionLabel } from "../format";
import { registerPatientFile } from "../actions";
import { ALLOWED_EXTENSIONS } from "../constants";
import { useInvalidatePatientFiles } from "../use-invalidate";
import {
  UploadError,
  prepareFile,
  uploadToImageKit,
  validateFile,
} from "../upload";

const NO_EVOLUTION = "none";

export function FileUploader({ patientId }: { patientId: string }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [evolutionId, setEvolutionId] = useState(NO_EVOLUTION);
  const { data: evolutions } = useEvolutions(patientId);
  const invalidate = useInvalidatePatientFiles(patientId);

  const onFile = async (file: File) => {
    try {
      validateFile(file);
    } catch (error) {
      toast.error(
        error instanceof UploadError ? error.message : "Archivo inválido",
      );
      return;
    }

    setUploading(true);
    try {
      const prepared = await prepareFile(file);
      const fileId = await uploadToImageKit(prepared, patientId);
      const result = await registerPatientFile({
        patient_id: patientId,
        evolution_id: evolutionId === NO_EVOLUTION ? null : evolutionId,
        imagekit_file_id: fileId,
        file_name: file.name.slice(0, 200),
      });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success("Archivo subido");
      await invalidate();
    } catch (error) {
      toast.error(
        error instanceof UploadError
          ? error.message
          : "No se pudo procesar el archivo.",
      );
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
      <div className="flex flex-1 flex-col gap-1.5 sm:max-w-xs">
        <Label htmlFor="rx-evolution">Asociar a evolución (opcional)</Label>
        <Select value={evolutionId} onValueChange={setEvolutionId}>
          <SelectTrigger id="rx-evolution" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={NO_EVOLUTION}>Sin asociar</SelectItem>
            {(evolutions?.evolutions ?? []).map((evolution) => (
              <SelectItem key={evolution.id} value={evolution.id}>
                {formatEvolutionLabel(evolution)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <input
        ref={inputRef}
        type="file"
        data-testid="rx-file-input"
        className="sr-only"
        accept={ALLOWED_EXTENSIONS.map((e) => `.${e}`).join(",")}
        tabIndex={-1}
        aria-label="Archivo de radiografía"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void onFile(file);
        }}
      />
      <Button
        type="button"
        disabled={uploading}
        onClick={() => inputRef.current?.click()}
      >
        {uploading ? (
          <Loader2 className="animate-spin" aria-hidden />
        ) : (
          <Upload aria-hidden />
        )}
        {uploading ? "Subiendo…" : "Subir archivo"}
      </Button>
    </div>
  );
}
