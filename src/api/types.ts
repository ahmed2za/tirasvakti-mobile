// Copied from tirasvakti web/src/api/types.ts; the server's admin answers.
export interface AdminBarber {
  id: number;
  name: string;
  is_active: boolean;
  position: number;
}

export interface AdminService {
  id: number;
  name_tr: string;
  name_en: string;
  duration_min: number;
  price_try: number;
  is_active: boolean;
  position: number;
}

export interface AdminBooking {
  id: string;
  barber_id: number;
  service_id: number | null;
  kind: "customer" | "block";
  status: "active" | "cancelled";
  source: "web" | "owner";
  start: string;
  end: string;
  customer_name: string | null;
  customer_phone: string | null;
  note: string | null;
}
