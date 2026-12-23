import { screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, expect, it, vi } from "vitest"
import { renderWithApi } from "../testing/render"
import type { ParkingSlotDetails } from "../types"
import UnparkModal from "./UnparkModal"

const CHECK_IN = "2020-01-01T08:00:00.000Z"

const vehicle = {
  id: "3",
  plateNumber: "ABC123",
  size: 1,
  checkInTime: CHECK_IN,
  lastCheckInTime: CHECK_IN,
  checkOutTime: null,
  lastEntryPoint: null,
  lastBillPaid: null,
  isContinuousRate: false,
  hoursParked: 0,
  totalContinuousBill: 0,
}
const parkingSlot: ParkingSlotDetails = { id: "9", type: 1, entryPointDistances: [], vehicle }

const getFee = vi.fn()
const unpark = vi.fn()
const onClose = vi.fn()
const fetchParkingSlots = vi.fn(async () => undefined)

const open = (slot = parkingSlot) =>
  renderWithApi(
    <UnparkModal isOpen parkingSlot={slot} onClose={onClose} fetchParkingSlots={fetchParkingSlots} />,
    {
      GetFeeToPay: (variables) => ({ getFeeToPay: getFee(variables) }),
      Unpark: ({ args }) => ({ unpark: unpark(args) }),
    }
  )

beforeEach(() => {
  for (const mock of [getFee, unpark, onClose, fetchParkingSlots]) mock.mockClear()
  getFee.mockReturnValue(5100)
})

it("previews the fee for leaving now", async () => {
  const before = Date.now()
  open()
  expect(await screen.findByText("P5,100.00")).toBeTruthy()
  const variables = getFee.mock.calls[0]?.[0]
  expect(variables.id).toBe(3)
  expect(new Date(variables.checkOutTime).getTime()).toBeGreaterThanOrEqual(before)
})

it("never proposes a check-out before a check-in dated ahead", async () => {
  const lastCheckInTime = new Date(Date.now() + 3_600_000).toISOString()
  open({ ...parkingSlot, vehicle: { ...vehicle, lastCheckInTime } })
  await screen.findByText("P5,100.00")
  const last = getFee.mock.calls.at(-1)?.[0]
  expect(new Date(last.checkOutTime).toISOString()).toBe(lastCheckInTime)
})

it("says so when the fee cannot be calculated instead of showing zero", async () => {
  getFee.mockImplementation(() => {
    throw new Error("Vehicle not found.")
  })
  open()
  expect(await screen.findByText("Could not calculate the fee.")).toBeTruthy()
  expect(screen.queryByText("P0.00")).toBeNull()
})

it("checks out at the previewed time, reports the fee and refreshes", async () => {
  unpark.mockReturnValue({
    errorMessage: null,
    vehicle: { ...vehicle, lastBillPaid: 5100, parkingSlot: null },
  })
  open()
  await screen.findByText("P5,100.00")
  await userEvent.click(screen.getByRole("button", { name: "Checkout" }))
  await waitFor(() => expect(fetchParkingSlots).toHaveBeenCalledOnce())
  expect(unpark).toHaveBeenCalledWith({
    parkingSlotId: 9,
    checkOutTime: getFee.mock.calls.at(-1)?.[0].checkOutTime,
  })
  expect(onClose).toHaveBeenCalledOnce()
  expect((await screen.findAllByText(/Total fee paid is P5,100\.00/)).length).toBeGreaterThan(0)
})

it("shows a rejected checkout and stays open", async () => {
  unpark.mockReturnValue({ errorMessage: "There is no vehicle parked.", vehicle: null })
  open()
  await screen.findByText("P5,100.00")
  await userEvent.click(screen.getByRole("button", { name: "Checkout" }))
  expect(await screen.findByText("There is no vehicle parked.")).toBeTruthy()
  expect(onClose).not.toHaveBeenCalled()
})
