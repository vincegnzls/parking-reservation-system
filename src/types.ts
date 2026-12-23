import type {
  GetParkingLotByIdQuery,
  GetParkingLotsQuery,
  MeQuery,
} from "./generated/graphql"

export type Operator = NonNullable<MeQuery["me"]>
export type ParkingLotSummary = NonNullable<GetParkingLotsQuery["getParkingLots"]>[number]
export type ParkingLotDetails = NonNullable<GetParkingLotByIdQuery["getParkingLotById"]>
export type ParkingSlotDetails = ParkingLotDetails["parkingSlots"][number]

// The size enums are owned by the domain layer and shared with the UI.
export { ParkingType, VehicleSize } from "../lib/serverless/domain/sizes"

/** A lot id from the URL, or null when it is not a positive whole number. */
export const parseLotId = (value: unknown): number | null => {
  const id = Number(value)
  return Number.isSafeInteger(id) && id > 0 ? id : null
}
