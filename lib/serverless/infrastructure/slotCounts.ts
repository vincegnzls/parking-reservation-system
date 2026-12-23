import type { DataSource } from "typeorm"
import { ParkingSlot } from "../entities/ParkingSlot"

export interface SlotCounts {
  total: number
  available: number
}

/** Slot totals for every lot in one grouped query, keyed by lot id. */
export async function countSlotsByLot(dataSource: DataSource): Promise<Map<number, SlotCounts>> {
  const rows = await dataSource
    .getRepository(ParkingSlot)
    .createQueryBuilder("slot")
    .select("slot.parkingLotId", "parkingLotId")
    .addSelect("COUNT(*)", "total")
    .addSelect("COUNT(*) FILTER (WHERE slot.isAvailable)", "available")
    .groupBy("slot.parkingLotId")
    .getRawMany<{ parkingLotId: number; total: string; available: string }>()

  // PostgreSQL returns COUNT as bigint, which node-postgres reads as a string.
  return new Map(
    rows.map((row) => [
      Number(row.parkingLotId),
      { total: Number(row.total), available: Number(row.available) },
    ])
  )
}
