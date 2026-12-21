import type { AdminBooking, AdminService } from "../api/types";
import type { Lang } from "../i18n";

export function serviceName(
  entry: AdminBooking,
  services: AdminService[],
  lang: Lang,
): string | null {
  const service = services.find((s) => s.id === entry.service_id);
  if (service === undefined) return null;
  return lang === "tr" ? service.name_tr : service.name_en;
}
