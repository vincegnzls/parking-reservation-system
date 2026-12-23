import {
  Box,
  Button,
  Flex,
  Heading,
  Popover,
  PopoverArrow,
  PopoverBody,
  PopoverCloseButton,
  PopoverContent,
  PopoverFooter,
  PopoverHeader,
  PopoverTrigger,
  Tag,
  Text,
} from "@chakra-ui/react"
import type { ReactNode } from "react"
import { ParkingType, VehicleSize } from "../types"
import type { ParkingSlotDetails } from "../types"
import { currencyFormat, formatDateTime } from "../utils/format"

interface ParkingSlotItemProps {
  parkingSlot: ParkingSlotDetails
  onUnpark: (parkingSlot: ParkingSlotDetails) => void
}

const InfoRow = ({ label, children }: { label: string; children: ReactNode }) => (
  <Flex direction="row" alignItems="start">
    <Text size="sm">{label}:</Text>
    <Tag size="md" borderRadius="full" variant="solid" bg="green.400" textAlign="center" ml={2}>
      {children}
    </Tag>
  </Flex>
)

const SlotCard = ({ parkingSlot }: { parkingSlot: ParkingSlotDetails }) => {
  const { vehicle } = parkingSlot
  const occupant = vehicle ? `${vehicle.plateNumber} (${VehicleSize[vehicle.size]})` : "VACANT"

  return (
    <Box
      bg={vehicle ? "tomato" : "green.400"}
      borderRadius={12}
      p={5}
      _hover={{ opacity: 0.8 }}
      transition="0.3s"
    >
      <Flex direction="column" justifyContent="center" alignItems="start" color="white">
        <Heading size="sm" textTransform="uppercase" fontWeight="bold">
          Slot {parkingSlot.id} ({ParkingType[parkingSlot.type]}) - {occupant}
        </Heading>
        <Heading size="sm" fontWeight="bold" mt={2}>
          Distances:
        </Heading>
        {parkingSlot.entryPointDistances.map(({ distance, entryPoint }) => (
          <Tag
            key={entryPoint.name}
            size="md"
            borderRadius="full"
            variant="solid"
            colorScheme="blackAlpha"
            textAlign="center"
            mt={2}
          >
            {entryPoint.name} - {distance}
          </Tag>
        ))}
      </Flex>
    </Box>
  )
}

const ParkingSlotItem = ({ parkingSlot, onUnpark }: ParkingSlotItemProps) => {
  const { vehicle } = parkingSlot

  if (!vehicle) {
    return (
      <Flex direction="column">
        <SlotCard parkingSlot={parkingSlot} />
      </Flex>
    )
  }

  return (
    <Popover isLazy>
      <PopoverTrigger>
        <Flex as="button" type="button" textAlign="start" direction="column">
          <SlotCard parkingSlot={parkingSlot} />
        </Flex>
      </PopoverTrigger>
      <PopoverContent width="inherit">
        <PopoverArrow />
        <PopoverCloseButton />
        <PopoverHeader>
          <Heading size="sm" fontWeight="bold" p={1}>
            Parking Information
          </Heading>
        </PopoverHeader>
        <PopoverBody p={3}>
          <Flex direction="column" alignItems="start" gap={3}>
            <InfoRow label="Slot">
              Slot {parkingSlot.id} ({ParkingType[parkingSlot.type]})
            </InfoRow>
            <InfoRow label="Plate Number">
              {vehicle.plateNumber} ({VehicleSize[vehicle.size]})
            </InfoRow>
            {vehicle.lastEntryPoint ? (
              <InfoRow label="Last Entry Point">{vehicle.lastEntryPoint.name}</InfoRow>
            ) : null}
            {vehicle.isContinuousRate && vehicle.checkInTime ? (
              <InfoRow label="1st Check In Time">{formatDateTime(vehicle.checkInTime)}</InfoRow>
            ) : null}
            {vehicle.lastCheckInTime ? (
              <InfoRow label="Check In Time">{formatDateTime(vehicle.lastCheckInTime)}</InfoRow>
            ) : null}
            {vehicle.checkOutTime ? (
              <InfoRow label="Check Out Time">{formatDateTime(vehicle.checkOutTime)}</InfoRow>
            ) : null}
            {typeof vehicle.lastBillPaid === "number" ? (
              <InfoRow label="Last Fee Paid">P{currencyFormat(vehicle.lastBillPaid)}</InfoRow>
            ) : null}
            <InfoRow label="Total Fee Paid">P{currencyFormat(vehicle.totalContinuousBill)}</InfoRow>
            <InfoRow label="Is Continuous Rate">{vehicle.isContinuousRate ? "YES" : "NO"}</InfoRow>
            <InfoRow label="Total Hours Parked">{Math.ceil(vehicle.hoursParked)}</InfoRow>
          </Flex>
        </PopoverBody>
        <PopoverFooter>
          <Button size="sm" w="100%" onClick={() => onUnpark(parkingSlot)}>
            Checkout
          </Button>
        </PopoverFooter>
      </PopoverContent>
    </Popover>
  )
}

export default ParkingSlotItem
