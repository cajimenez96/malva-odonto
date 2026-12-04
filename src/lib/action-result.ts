/** Shared result contract for server actions: never throw to the client, return this. */
export type ActionResult<T> =
  | { ok: true; data: T }
  | {
      ok: false;
      error: string;
      fieldErrors?: Record<string, string[]>;
    };

export function success<T>(data: T): ActionResult<T> {
  return { ok: true, data };
}

export const NETWORK_ERROR =
  "No se pudo conectar con el servidor. Revisá tu conexión e intentá de nuevo.";

/**
 * Calls a server action from the client. A network failure makes the action
 * promise reject; turn it into a regular failure so forms show the error and
 * keep the user's input instead of hanging or throwing.
 */
export async function callAction<T>(
  action: () => Promise<ActionResult<T>>,
): Promise<ActionResult<T>> {
  try {
    return await action();
  } catch {
    return failure(NETWORK_ERROR);
  }
}

export function failure(
  error: string,
  fieldErrors?: Record<string, string[]>,
): ActionResult<never> {
  return { ok: false, error, fieldErrors };
}
