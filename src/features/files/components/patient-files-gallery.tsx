"use client";

import { useState } from "react";
import { format, parseISO } from "date-fns";
import { es } from "date-fns/locale";
import { Download, FileText, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";

import { STORAGE_NOT_CONFIGURED_MESSAGE } from "../constants";
import { formatEvolutionLabel, formatFileSize } from "../format";
import {
  useDeletePatientFile,
  usePatientFiles,
  useSignedUrl,
} from "../queries";
import type { PatientFileItem } from "../schemas";
import { FileUploader } from "./file-uploader";

const isPdf = (file: PatientFileItem) => file.mime_type === "application/pdf";

function Thumbnail({
  file,
  enabled,
}: {
  file: PatientFileItem;
  enabled: boolean;
}) {
  const pdf = isPdf(file);
  const { data: url, isError } = useSignedUrl(file.id, enabled && !pdf);

  if (pdf) {
    return (
      <div className="flex h-full items-center justify-center bg-muted">
        <FileText className="size-10 text-muted-foreground" aria-hidden />
      </div>
    );
  }
  if (isError) {
    return (
      <div className="flex h-full items-center justify-center bg-muted p-2 text-center text-xs text-muted-foreground">
        No se pudo cargar la vista previa
      </div>
    );
  }
  if (!url) return <Skeleton className="h-full w-full rounded-none" />;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL, not optimizable
    <img
      src={url}
      alt={file.file_name}
      loading="lazy"
      className="h-full w-full object-cover"
    />
  );
}

function FileViewer({
  file,
  onClose,
}: {
  file: PatientFileItem | null;
  onClose: () => void;
}) {
  const open = file !== null;
  const { data: url, isError } = useSignedUrl(file?.id ?? "", open);
  const { data: downloadUrl } = useSignedUrl(file?.id ?? "", open, true);

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle className="break-all">{file?.file_name}</DialogTitle>
          <DialogDescription>
            Enlace temporal: vence a los 15 minutos.
          </DialogDescription>
        </DialogHeader>
        <div className="min-h-48">
          {isError ? (
            <p role="alert" className="text-sm text-destructive">
              No se pudo abrir el archivo.
            </p>
          ) : !url || !file ? (
            <Skeleton className="h-64 w-full" />
          ) : isPdf(file) ? (
            <iframe
              src={url}
              title={file.file_name}
              className="h-[65vh] w-full rounded-md border"
            />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL
            <img
              src={url}
              alt={file.file_name}
              className="mx-auto max-h-[65vh] w-auto max-w-full rounded-md"
            />
          )}
        </div>
        <DialogFooter>
          {downloadUrl ? (
            <Button asChild variant="outline">
              <a href={downloadUrl} rel="noreferrer">
                <Download aria-hidden /> Descargar
              </a>
            </Button>
          ) : (
            <Button variant="outline" disabled>
              <Download aria-hidden /> Descargar
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function FileCard({
  file,
  configured,
  onOpen,
  onDelete,
}: {
  file: PatientFileItem;
  configured: boolean;
  onOpen: () => void;
  onDelete: () => void;
}) {
  return (
    <Card className="overflow-hidden py-0">
      <button
        type="button"
        onClick={onOpen}
        aria-label={`Abrir ${file.file_name}`}
        className="block aspect-[4/3] w-full overflow-hidden focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Thumbnail file={file} enabled={configured} />
      </button>
      <CardContent className="flex flex-col gap-1 pb-3">
        <p className="truncate text-sm font-medium" title={file.file_name}>
          {file.file_name}
        </p>
        <p className="text-xs text-muted-foreground">
          {format(parseISO(file.created_at), "dd/MM/yyyy", { locale: es })} ·{" "}
          {formatFileSize(file.size_bytes)}
          {file.uploader ? ` · ${file.uploader.full_name}` : ""}
        </p>
        {file.evolution && (
          <p className="truncate text-xs text-muted-foreground">
            Evolución: {formatEvolutionLabel(file.evolution)}
          </p>
        )}
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="mt-1 self-start text-destructive"
          onClick={onDelete}
        >
          <Trash2 aria-hidden /> Eliminar
        </Button>
      </CardContent>
    </Card>
  );
}

export function PatientFilesGallery({ patientId }: { patientId: string }) {
  const { data, isPending, isError, refetch } = usePatientFiles(patientId);
  const [viewing, setViewing] = useState<PatientFileItem | null>(null);
  const [deleting, setDeleting] = useState<PatientFileItem | null>(null);
  const deleteMutation = useDeletePatientFile(patientId);

  const confirmDelete = async () => {
    if (!deleting) return;
    const result = await deleteMutation.mutateAsync(deleting.id);
    if (result.ok) {
      toast.success("Archivo eliminado");
    } else {
      toast.error(result.error);
    }
    setDeleting(null);
  };

  if (data && !data.allowed) return null;

  return (
    <section aria-labelledby="rx-title" className="flex flex-col gap-3">
      <h2 id="rx-title" className="text-lg font-semibold">
        Radiografías y archivos
      </h2>

      {isPending ? (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Skeleton className="aspect-[4/3] w-full" />
          <Skeleton className="aspect-[4/3] w-full" />
        </div>
      ) : isError ? (
        <div role="alert" className="flex flex-col items-start gap-2">
          <p className="text-sm text-destructive">
            No se pudieron cargar los archivos.
          </p>
          <Button type="button" variant="outline" onClick={() => refetch()}>
            Reintentar
          </Button>
        </div>
      ) : (
        <>
          {!data.configured ? (
            <Alert role="status">
              <AlertDescription>
                {STORAGE_NOT_CONFIGURED_MESSAGE}
              </AlertDescription>
            </Alert>
          ) : (
            <FileUploader patientId={patientId} />
          )}

          {data.files.length === 0 ? (
            <p className="py-4 text-center text-sm text-muted-foreground">
              Todavía no hay archivos para este paciente.
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
              {data.files.map((file) => (
                <FileCard
                  key={file.id}
                  file={file}
                  configured={data.configured}
                  onOpen={() => setViewing(file)}
                  onDelete={() => setDeleting(file)}
                />
              ))}
            </div>
          )}
        </>
      )}

      <FileViewer file={viewing} onClose={() => setViewing(null)} />

      <Dialog
        open={deleting !== null}
        onOpenChange={(o) => !o && setDeleting(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Eliminar archivo</DialogTitle>
            <DialogDescription>
              Se borrará {deleting?.file_name} del almacenamiento y de la ficha.
              Esta acción no se puede deshacer.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeleting(null)}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={deleteMutation.isPending}
              onClick={confirmDelete}
            >
              {deleteMutation.isPending ? "Eliminando…" : "Eliminar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
