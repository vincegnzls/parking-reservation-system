import { screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, expect, it, vi } from "vitest"
import { renderWithApi } from "../testing/render"
import type { Handlers } from "../testing/render"
import ParkModal from "./ParkModal"

vi.mock("next/router", () => ({ useRouter: () => ({ query: { id: "5" } }) }))

const LONG_AGO = "2020-01-01T08:00:00.000Z"

const park = vi.fn()
const fetchParkingSlots = vi.fn(async () => undefined)

const handlers: Handlers = {
  GetEntryPointsById: () => ({ getEntryPointsById: [{ id: "11", name: "Entry Point A" }] }),
  GetVehicleByPlateNumber: ({ plateNumber }) => ({
    getVehicleByPlateNumber:
      plateNumber === "OLD1"
        ? { id: "3", size: 2, checkInTime: LONG_AGO, lastCheckInTime: LONG_AGO, checkOutTime: LONG_AGO }
        : null,
  }),
  Park: ({ args }) => ({ park: park(args) }),
}

const parked = (plateNumber: string) => ({
  errorMessage: null,
  vehicle: {
    id: "3",
    plateNumber,
    size: 1,
    checkInTime: LONG_AGO,
    checkOutTime: null,
    lastBillPaid: null,
    parkingSlot: null,
    totalContinuousBill: 0,
    isContinuousRate: false,
  },
})

async function openDialog() {
  const user = userEvent.setup()
  renderWithApi(<ParkModal fetchParkingSlots={fetchParkingSlots} />, handlers)
  await user.click(screen.getByRole("button", { name: "Park" }))
  await screen.findByRole("option", { name: "Entry Point A" })
  await user.selectOptions(screen.getByLabelText("Entry Point:"), "11")
  return user
}

beforeEach(() => {
  park.mockReset()
  fetchParkingSlots.mockClear()
})

it("parks a new vehicle now and refreshes the lot", async () => {
  park.mockReturnValue(parked("NEW1"))
  const before = Date.now()
  const user = await openDialog()
  await user.type(screen.getByLabelText("Plate Number:"), "NEW1")
  await user.selectOptions(screen.getByLabelText("Size:"), "S")
  await user.click(screen.getByRole("button", { name: "Park" }))

  await waitFor(() => expect(fetchParkingSlots).toHaveBeenCalledOnce())
  const args = park.mock.calls[0]?.[0]
  expect(args).toMatchObject({ plateNumber: "NEW1", size: 1, entryPointId: 11, parkingLotId: 5 })
  expect(new Date(args.checkInTime).getTime()).toBeGreaterThanOrEqual(before)
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
})

it("fills in a returning vehicle's size but not its old check-out time", async () => {
  park.mockReturnValue(parked("OLD1"))
  const before = Date.now()
  const user = await openDialog()
  await user.type(screen.getByLabelText("Plate Number:"), "OLD1")
  await waitFor(() => expect(screen.getByLabelText("Size:")).toHaveProperty("value", "2"))
  await user.click(screen.getByRole("button", { name: "Park" }))

  await waitFor(() => expect(park).toHaveBeenCalledOnce())
  const args = park.mock.calls[0]?.[0]
  expect(args).toMatchObject({ plateNumber: "OLD1", size: 2 })
  expect(new Date(args.checkInTime).getTime()).toBeGreaterThanOrEqual(before)
})

it("shows why a vehicle could not be parked and stays open", async () => {
  park.mockReturnValue({ errorMessage: "No available parking slot.", vehicle: null })
  const user = await openDialog()
  await user.type(screen.getByLabelText("Plate Number:"), "NEW1")
  await user.selectOptions(screen.getByLabelText("Size:"), "L")
  await user.click(screen.getByRole("button", { name: "Park" }))

  expect(await screen.findByText("No available parking slot.")).toBeTruthy()
  expect(screen.getByRole("dialog")).toBeTruthy()
  expect(fetchParkingSlots).not.toHaveBeenCalled()
})
