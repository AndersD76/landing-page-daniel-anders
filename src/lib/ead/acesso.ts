import { and, gt, isNull, or, sql } from "drizzle-orm";
import { eadEnrollments } from "@/lib/db/ead-schema";

/** Matrícula que dá acesso: não reembolsada e dentro dos 12 meses. */
export function matriculaValida() {
  return and(isNull(eadEnrollments.revogadaEm), or(isNull(eadEnrollments.expiraEm), gt(eadEnrollments.expiraEm, sql`now()`)));
}
