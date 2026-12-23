import "server-only";

import { createClient } from "@/lib/supabase/server";

export type WorkshopVehicle = {
  id: string;
  client_id: string;
  plate: string;
  make: string;
  model: string;
  year: number | null;
  color: string | null;
  vin: string | null;
  notes: string | null;
  is_active: boolean;
  created_by: string;
  created_at: string;
  updated_at: string;
};

export async function getVehicles(): Promise<WorkshopVehicle[]> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("vehicles")
    .select(
      "id, client_id, plate, make, model, year, color, vin, notes, is_active, created_by, created_at, updated_at",
    )
    .order("plate", { ascending: true });

  if (error) {
    throw new Error("No se pudieron obtener los vehículos.");
  }

  return (data ?? []) as WorkshopVehicle[];
}
