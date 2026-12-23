import { SimpleGrid } from "@chakra-ui/react"
import type { ParkingSlotDetails } from "../types"
import ParkingSlotItem from "./ParkingSlotItem"

interface ParkingSlotListProps {
  parkingSlots: ParkingSlotDetails[]
  onUnpark: (parkingSlot: ParkingSlotDetails) => void
}

const ParkingSlotList = ({ parkingSlots, onUnpark }: ParkingSlotListProps) => (
  <SimpleGrid spacing={4} columns={6} minChildWidth="230px">
    {parkingSlots.map((parkingSlot) => (
      <ParkingSlotItem key={parkingSlot.id} parkingSlot={parkingSlot} onUnpark={onUnpark} />
    ))}
  </SimpleGrid>
)

export default ParkingSlotList
