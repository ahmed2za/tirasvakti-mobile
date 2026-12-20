import type { AdminBarber, AdminBooking, AdminService } from "../api/types";

export const barbers: AdminBarber[] = [
  { id: 2, name: "Mehmet", is_active: true, position: 2 },
  { id: 1, name: "Ahmet", is_active: true, position: 1 },
  { id: 3, name: "Can", is_active: false, position: 3 },
];

export const services: AdminService[] = [
  {
    id: 7,
    name_tr: "Saç kesimi",
    name_en: "Haircut",
    duration_min: 30,
    price_try: 300,
    is_active: true,
    position: 1,
  },
];

export function booking(over: Partial<AdminBooking> = {}): AdminBooking {
  return {
    id: "b1",
    barber_id: 1,
    service_id: 7,
    kind: "customer",
    status: "active",
    source: "web",
    // 09:00 to 09:30 in Istanbul.
    start: "2026-12-18T06:00:00Z",
    end: "2026-12-18T06:30:00Z",
    customer_name: "Ali Yılmaz",
    customer_phone: "+905551112233",
    note: null,
    ...over,
  };
}
