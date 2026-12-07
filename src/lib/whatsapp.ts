import { format } from "date-fns";
import { es } from "date-fns/locale";

const ARGENTINA_MOBILE_PREFIX = "549";
/** Area code + subscriber number is always 10 digits in Argentina. */
const NATIONAL_LENGTH = 10;

/** Strips a leading trunk "0" and the mobile "15" that follows the area code (2-4 digits). */
function toNationalNumber(digits: string): string | null {
  const national = digits.replace(/^0+/, "");
  if (national.length === NATIONAL_LENGTH) return national;
  // With the "15" mobile prefix the number is 12 digits: area (2-4) + "15" + subscriber.
  if (national.length === NATIONAL_LENGTH + 2) {
    for (const areaLength of [2, 3, 4]) {
      if (national.slice(areaLength, areaLength + 2) === "15") {
        return national.slice(0, areaLength) + national.slice(areaLength + 2);
      }
    }
  }
  return null;
}

/**
 * Normalizes an Argentine phone to the international digits wa.me expects
 * ("549" + area code + number, no leading 0, no "15"). Returns null when invalid.
 */
export function normalizeArgentinePhone(raw: string): string | null {
  const digits = raw.replace(/\D/g, "");
  if (!digits) return null;

  let national: string | null;
  if (digits.startsWith("54") && digits.length >= NATIONAL_LENGTH + 2) {
    // Already international; the mobile "9" may be missing. No area code starts with 9.
    const rest = digits.slice(2).replace(/^9/, "");
    national = toNationalNumber(rest);
  } else {
    national = toNationalNumber(digits);
  }
  if (!national) return null;

  const result = ARGENTINA_MOBILE_PREFIX + national;
  return result.length === 13 ? result : null;
}

/** wa.me link with a prefilled message, or null when the phone is invalid. */
export function whatsappUrl(phone: string, message: string): string | null {
  const normalized = normalizeArgentinePhone(phone);
  if (!normalized) return null;
  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
}

/** Reminder text for an appointment; the date is formatted in the browser's local time. */
export function appointmentReminderMessage({
  patientFirstName,
  doctorName,
  startsAt,
}: {
  patientFirstName: string;
  doctorName: string;
  startsAt: Date;
}): string {
  const day = format(startsAt, "EEEE d 'de' MMMM", { locale: es });
  const time = format(startsAt, "HH:mm");
  return `Hola ${patientFirstName}, te recordamos tu turno con ${doctorName} el ${day} a las ${time} en Malva Odontología. Por favor confirmanos tu asistencia. ¡Gracias!`;
}

/** Invitation to book a check-up for a patient who has not visited in 6+ months. */
export function checkupReminderMessage({
  patientFirstName,
  doctorName,
}: {
  patientFirstName: string;
  doctorName: string;
}): string {
  return `Hola ${patientFirstName}, ¡te extrañamos en Malva Odontología! Ya pasaron más de 6 meses desde tu última visita con ${doctorName}. ¿Querés que te reservemos un turno para un control? Respondé este mensaje y coordinamos.`;
}
