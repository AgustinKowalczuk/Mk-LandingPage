import "server-only";

import { createClient } from "@/lib/supabase/server";

export type WorkshopClient = {
  id: string;
  full_name: string;
  phone: string;
  email: string | null;
  document_number: string | null;
  address: string | null;
  notes: string | null;
  is_active: boolean;
  created_by: string;
  created_at: string;
  updated_at: string;
};

export async function getClients(): Promise<WorkshopClient[]> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("clients")
    .select(
      "id, full_name, phone, email, document_number, address, notes, is_active, created_by, created_at, updated_at",
    )
    .order("full_name", { ascending: true });

  if (error) {
    throw new Error("No se pudieron obtener los clientes.");
  }

  return (data ?? []) as WorkshopClient[];
}
