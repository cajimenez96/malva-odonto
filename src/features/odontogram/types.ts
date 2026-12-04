// Contract from Architecture.md §5.A (odontograms.teeth_data). Keep in sync.
export type FaceCondition = "caries" | "restauracion" | "sellador" | null;

export type ToothWholeStatus =
  | "sano"
  | "extraccion_indicada"
  | "ausente"
  | "conducto"
  | "corona"
  | "implante";

export type ToothFace = "top" | "bottom" | "left" | "right" | "center";

export interface ToothState {
  status: ToothWholeStatus;
  faces: Record<ToothFace, FaceCondition>;
  notes?: string;
}

/** Key = FDI number ("11".."48" adult, "51".."85" temporary). */
export type OdontogramData = Record<string, ToothState>;

export type OdontogramPayload = {
  teethData: OdontogramData;
  updatedAt: string | null;
  updatedByName: string | null;
};
