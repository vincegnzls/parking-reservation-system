import type { DataSource } from "typeorm"
import { beforeAll, describe, expect, it, vi } from "vitest"
import type { ParkingService } from "../../application/ParkingService"
import { DomainError } from "../../domain/errors"
import { User } from "../../entities/User"
import { Vehicle } from "../../entities/Vehicle"
import { hashPassword, setSessionCookie } from "../../utils/security"
import type { GraphQLContext } from "../context"
import { createSchema } from "../schema"
import { createApolloServer } from "../server"

vi.mock("../../utils/security", async (original) => ({
  ...(await original<typeof import("../../utils/security")>()),
  setSessionCookie: vi.fn(),
}))

type Server = ReturnType<typeof createApolloServer>
let server: Server

beforeAll(async () => {
  server = createApolloServer(await createSchema(), true)
})

interface Fakes {
  userId?: number | null
  parking?: Partial<ParkingService>
  findOne?: (entity: unknown, options: unknown) => unknown
}

/** Runs one operation with the database and use cases replaced by fakes. */
async function run(query: string, { userId = 7, parking = {}, findOne = () => null }: Fakes = {}) {
  const dataSource = {
    getRepository: (entity: unknown) => ({
      findOne: async (options: unknown) => findOne(entity, options),
      findOneOrFail: async (options: unknown) => findOne(entity, options),
    }),
  } as unknown as DataSource
  const contextValue = { req: {}, res: {}, userId, dataSource, parking } as GraphQLContext
  const response = await server.executeOperation({ query }, { contextValue })
  if (response.body.kind !== "single") throw new Error("Expected a single result")
  return response.body.singleResult
}

const PARK = `mutation {
  park(args: { parkingLotId: 1, entryPointId: 2, plateNumber: "ABC", size: 1 }) {
    errorMessage
    vehicle { plateNumber }
  }
}`

describe("authorization", () => {
  it.each([
    PARK,
    "mutation { unpark(args: { parkingSlotId: 1 }) { errorMessage } }",
    "mutation { createParkingLot(args: { sCount: 1, mCount: 1, lCount: 1, entryPointsCount: 3 }) { id } }",
    "mutation { logout }",
    "{ getParkingLots { id } }",
    "{ getParkingLotById(id: 1) { id } }",
    "{ getEntryPointsById(id: 1) { id } }",
    "{ getVehicles { id } }",
    "{ getVehicleById(id: 1) { id } }",
    '{ getVehicleByPlateNumber(plateNumber: "A") { id } }',
    '{ getFeeToPay(id: 1, checkOutTime: "2026-01-01T00:00:00.000Z") }',
    "{ getUser(userId: 1) { userId } }",
  ])("rejects anonymous callers: %s", async (query) => {
    const park = vi.fn()
    const { errors } = await run(query, { userId: null, parking: { park } })
    expect(errors?.[0]?.extensions?.code).toBe("UNAUTHENTICATED")
    expect(park).not.toHaveBeenCalled()
  })

  it("lets operators read only their own account", async () => {
    const { errors } = await run("{ getUser(userId: 8) { userId } }", { userId: 7 })
    expect(errors?.[0]).toMatchObject({ message: "Access denied", extensions: { code: "FORBIDDEN" } })
  })

  it("answers `me` with null instead of an error when signed out", async () => {
    expect(await run("{ me { userId } }", { userId: null })).toMatchObject({ data: { me: null } })
  })
})

describe("park", () => {
  it("passes the arguments to the use case and returns the parked vehicle", async () => {
    const park = vi.fn().mockResolvedValue(42)
    const vehicle = Object.assign(new Vehicle(), { id: 42, plateNumber: "ABC" })
    const findOne = vi.fn().mockReturnValue(vehicle)
    const { data, errors } = await run(PARK, { parking: { park }, findOne })
    expect(errors).toBeUndefined()
    expect(data?.park).toEqual({ errorMessage: null, vehicle: { plateNumber: "ABC" } })
    expect(park).toHaveBeenCalledWith(
      expect.objectContaining({ parkingLotId: 1, entryPointId: 2, plateNumber: "ABC", size: 1 })
    )
    expect(findOne).toHaveBeenCalledWith(Vehicle, expect.objectContaining({ where: { id: 42 } }))
  })

  it("returns business-rule failures as errorMessage", async () => {
    const park = vi.fn().mockRejectedValue(new DomainError("CONFLICT", "No available parking slot."))
    const { data, errors } = await run(PARK, { parking: { park } })
    expect(errors).toBeUndefined()
    expect(data?.park).toEqual({ errorMessage: "No available parking slot.", vehicle: null })
  })

  it("masks and logs unexpected failures", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined)
    const park = vi.fn().mockRejectedValue(new Error("connection to db-1 refused"))
    const { errors } = await run(PARK, { parking: { park } })
    expect(errors?.[0]?.message).toBe("Internal server error")
    expect(JSON.stringify(errors)).not.toContain("db-1")
    expect(log).toHaveBeenCalledOnce()
    log.mockRestore()
  })
})

describe("getFeeToPay", () => {
  it("quotes the fee at the requested time", async () => {
    const quoteFee = vi.fn().mockResolvedValue(60)
    const { data } = await run('{ getFeeToPay(id: 3, checkOutTime: "2026-01-01T04:00:00.000Z") }', {
      parking: { quoteFee },
    })
    expect(data).toEqual({ getFeeToPay: 60 })
    expect(quoteFee).toHaveBeenCalledWith(3, new Date("2026-01-01T04:00:00.000Z"))
  })
})

describe("login", () => {
  const login = (password: string) =>
    `mutation { login(username: "ada", password: "${password}") { errors { field message } user { userId } } }`
  const stored = async () =>
    Object.assign(new User(), { userId: 7, username: "ada", password: await hashPassword("correct") })

  it("signs in with the right password", async () => {
    vi.mocked(setSessionCookie).mockClear()
    const user = await stored()
    const { data } = await run(login("correct"), { userId: null, findOne: () => user })
    expect(data?.login).toEqual({ errors: null, user: { userId: "7" } })
    expect(setSessionCookie).toHaveBeenCalledWith(expect.anything(), expect.anything(), 7)
  })

  it("gives the same answer for an unknown user and a wrong password", async () => {
    vi.mocked(setSessionCookie).mockClear()
    const user = await stored()
    const wrongPassword = await run(login("wrong"), { userId: null, findOne: () => user })
    const unknownUser = await run(login("wrong"), { userId: null, findOne: () => null })
    expect(wrongPassword.data?.login).toEqual({
      errors: [{ field: "password", message: "Incorrect username or password." }],
      user: null,
    })
    expect(unknownUser.data).toEqual(wrongPassword.data)
    expect(setSessionCookie).not.toHaveBeenCalled()
  })
})
