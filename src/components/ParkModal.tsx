import { useEffect, useState } from "react"
import { useLazyQuery, useMutation, useQuery } from "@apollo/client"
import {
  useDisclosure,
  Button,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalCloseButton,
  ModalBody,
  ModalFooter,
  Flex,
  FormControl,
  FormLabel,
  Input,
  Select,
  Alert,
  AlertIcon,
  useToast,
} from "@chakra-ui/react"
import DatePicker from "react-datepicker"
import "react-datepicker/dist/react-datepicker.css"
import { Form, Formik } from "formik"
import { useRouter } from "next/router"
import { GET_ENTRY_POINTS_BY_ID, GET_VEHICLE_BY_PLATE_NUMBER } from "../queries"
import { VehicleSize, parseLotId } from "../types"
import { nowOrLater } from "../utils/format"
import { PARK } from "../mutations"
import CustomDateInput from "./CustomDateInput"

interface ParkModalProps {
  fetchParkingSlots?: () => Promise<void>
}

const initialValues = { entryPointId: "", plateNumber: "" }

const VEHICLE_SIZES = [VehicleSize.S, VehicleSize.M, VehicleSize.L]

/** Mounted only while the dialog is open, so every visit starts clean. */
const ParkForm = ({ fetchParkingSlots, onClose }: ParkModalProps & { onClose: () => void }) => {
  const router = useRouter()
  const toast = useToast()
  const parkingLotId = parseLotId(router.query.id) ?? 0
  const entryPointsQuery = useQuery(GET_ENTRY_POINTS_BY_ID, {
    variables: { id: parkingLotId },
    skip: parkingLotId === 0,
  })
  const [getVehicle, { data }] = useLazyQuery(
    GET_VEHICLE_BY_PLATE_NUMBER,
    { fetchPolicy: "no-cache" }
  )
  const [park] = useMutation(PARK)
  const [checkInTime, setCheckInTime] = useState<Date | null>(new Date())
  const [errorMessage, setErrorMessage] = useState<string>("")
  const [carSize, setCarSize] = useState<string>("")

  const knownVehicle = data?.getVehicleByPlateNumber
  const lastCheckOut = knownVehicle?.checkOutTime

  // Fill in the size of a returning vehicle, and clear it again when the plate
  // changes to one we do not know. A size picked by hand is left alone.
  useEffect(() => {
    setCarSize(knownVehicle ? String(knownVehicle.size) : "")
    // The API rejects a check-in before the previous check-out. Otherwise the
    // default stays "now": defaulting to the previous check-out would bill the
    // time in between as part of a continuous stay.
    if (knownVehicle?.checkOutTime) setCheckInTime(nowOrLater(knownVehicle.checkOutTime))
  }, [knownVehicle?.id, knownVehicle?.size, knownVehicle?.checkOutTime]) // eslint-disable-line react-hooks/exhaustive-deps

  const onSubmit = async (values: typeof initialValues) => {
    setErrorMessage("")

    let result
    try {
      result = await park({
        variables: {
          args: {
            plateNumber: values.plateNumber,
            checkInTime,
            parkingLotId,
            entryPointId: parseInt(values.entryPointId),
            size: parseInt(carSize),
          },
        },
      })
    } catch (_) {
      setErrorMessage("Parking failed. Please try again.")
      return
    }

    const data = result.data
    if (!data?.park || data.park.errorMessage) {
      setErrorMessage(data?.park?.errorMessage ?? "Parking failed. Please try again.")
    } else {
      toast({
        title: "Parking Success",
        description: `Vehicle with plate number ${
          data?.park?.vehicle?.plateNumber
        } has been successfully parked to the nearest entrance! ${
          data?.park?.vehicle?.isContinuousRate
            ? "Continuous rate has been applied."
            : ""
        }`,
        status: "success",
        duration: 9000,
        isClosable: true,
        position: "top",
      })

      onClose()

      if (fetchParkingSlots) {
        await fetchParkingSlots()
      }
    }
  }

  const onPlateNumberChange = (value: string) => {
    const plateNumber = value.trim()
    // A failed lookup only means the form is not pre-filled.
    if (plateNumber) void getVehicle({ variables: { plateNumber } })
  }

  return (
    <Formik
      initialValues={initialValues}
      onSubmit={onSubmit}
    >
      {({ values, handleChange, isSubmitting }) => (
        <Form>
          <ModalHeader>Park a Car</ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            <FormControl>
              <FormLabel fontWeight="normal" mb={0}>Entry Point:</FormLabel>
              <Select
                placeholder="Select Entry Point"
                name="entryPointId"
                required
                value={values.entryPointId}
                onChange={handleChange}
              >
                {entryPointsQuery.data?.getEntryPointsById?.map((entryPoint) => (
                  <option key={entryPoint.id} value={entryPoint.id}>
                    {entryPoint.name}
                  </option>
                ))}
              </Select>
            </FormControl>
            <FormControl mt={2}>
              <FormLabel fontWeight="normal" mb={0}>Plate Number:</FormLabel>
              <Input
                maxLength={20}
                type="text"
                name="plateNumber"
                required
                value={values.plateNumber}
                onChange={(event) => {
                  handleChange(event)
                  onPlateNumberChange(event.target.value)
                }}
              />
            </FormControl>
            <FormControl mt={2}>
              <FormLabel fontWeight="normal" mb={0}>Size:</FormLabel>
              <Select
                placeholder="Select Car Size"
                name="size"
                required
                value={carSize}
                onChange={(e) => setCarSize(e.target.value)}
              >
                {VEHICLE_SIZES.map((size) => (
                  <option key={size} value={size}>
                    {VehicleSize[size]}
                  </option>
                ))}
              </Select>
            </FormControl>
            <FormControl mt={2}>
              <FormLabel fontWeight="normal" mb={0}>Check In Time:</FormLabel>
              <DatePicker
                name="checkInTime"
                minDate={lastCheckOut ? new Date(lastCheckOut) : undefined}
                required
                selected={checkInTime}
                onChange={(date) => setCheckInTime(date)}
                showTimeSelect
                dateFormat="MMM d, yyyy h:mm aa"
                timeIntervals={1}
                customInput={<CustomDateInput />}
              />
            </FormControl>
            {errorMessage.length ? (
              <Alert status="error" mt={4}>
                <AlertIcon />
                {errorMessage}
              </Alert>
            ) : null}
          </ModalBody>

          <ModalFooter>
            <Flex justifyContent="space-between" w="100%">
              <Button
                type="submit"
                _hover={{ opacity: 0.8 }}
                bg="#37b47e"
                color="white"
                isLoading={isSubmitting}
              >
                Park
              </Button>
              <Button colorScheme="blue" onClick={onClose}>
                Close
              </Button>
            </Flex>
          </ModalFooter>
        </Form>
      )}
    </Formik>
  )
}

const ParkModal = ({ fetchParkingSlots }: ParkModalProps) => {
  const { isOpen, onOpen, onClose } = useDisclosure()

  return (
    <>
      <Button
        _hover={{ opacity: 0.8 }}
        bg="#37b47e"
        color="white"
        size="md"
        onClick={onOpen}
      >
        Park
      </Button>

      <Modal isOpen={isOpen} onClose={onClose}>
        <ModalOverlay />
        <ModalContent>
          <ParkForm fetchParkingSlots={fetchParkingSlots} onClose={onClose} />
        </ModalContent>
      </Modal>
    </>
  )
}

export default ParkModal
