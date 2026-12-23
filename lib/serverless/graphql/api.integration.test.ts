import { createServer } from "node:http"
import type { Server } from "node:http"
import type { AddressInfo } from "node:net"
import type { NextApiRequest, NextApiResponse } from "next"
import type { DataSource } from "typeorm"
import { afterAll, beforeAll, beforeEach, expect, it, vi } from "vitest"
import handler from "../../../pages/api/graphql"
import { createDataSource } from "../infrastructure/dataSource"

/**
 * The API route over HTTP against a real PostgreSQL database, with the schema
 * built by the migrations. Reads the DB_* variables. Every table is emptied
 * between tests, so it refuses any database not named "*_test".
 */
const databaseName = process.env.DB_NAME ?? ""
if (!databaseName.endsWith("_test")) {
  throw new Error('Integration tests erase data. Set DB_NAME to a database ending in "_test".')
}
vi.stubEnv("SESSION_SECRET", "integration-test-secret-0123456789abcdef")

let database: DataSource
let server: Server
let url: string
let cookie = ""

beforeAll(async () => {
  database = await createDataSource({ synchronize: false }).initialize()
  await database.runMigrations({ transaction: "each" })

  // The parts of the Next.js request and response helpers the route relies on.
  server = createServer(async (req, res) => {
    const chunks: Buffer[] = []
    for await (const chunk of req) chunks.push(chunk as Buffer)
    const text = Buffer.concat(chunks).toString()
    const cookies = Object.fromEntries(
      (req.headers.cookie ?? "").split("; ").filter(Boolean).map((pair) => {
        const at = pair.indexOf("=")
        return [pair.slice(0, at), decodeURIComponent(pair.slice(at + 1))]
      })
    )
    const response = Object.assign(res, {
      status(code: number) {
        res.statusCode = code
        return response
      },
      send(body: string) {
        res.end(body)
      },
    }) as unknown as NextApiResponse
    const request = Object.assign(req, { body: text ? JSON.parse(text) : undefined, cookies, query: {} })
    await handler(request as unknown as NextApiRequest, response)
  })
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve))
  url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/graphql`
})

afterAll(async () => {
  await new Promise((resolve) => server?.close(resolve))
  await database?.destroy()
})

async function post(query: string, session = cookie) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json", cookie: session },
    body: JSON.stringify({ query }),
  })
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- ad hoc query results
  const body = (await response.json()) as { data: any; errors?: { message: string }[] }
  return { ...body, setCookie: response.headers.get("set-cookie") }
}

async function ok(query: string) {
  const { data, errors } = await post(query)
  expect(errors).toBeUndefined()
  return data
}

const register = (username: string) =>
  `mutation { registerUser(firstName: "Ada", lastName: "Lovelace", username: "${username}", password: "correct horse battery") { userId } }`

const park = (lotId: string, entryId: string, plate: string, size: number, at?: string) =>
  `mutation { park(args: { parkingLotId: ${lotId}, entryPointId: ${entryId}, plateNumber: "${plate}", size: ${size}${
    at ? `, checkInTime: "${at}"` : ""
  } }) { errorMessage vehicle { id parkingSlot { id type } } } }`

const createLot = async () => {
  const data = await ok(
    "mutation { createParkingLot(args: { sCount: 1, mCount: 1, lCount: 1, entryPointsCount: 3 }) { id parkingSlotsCount availableSlots entryPoints { id } } }"
  )
  return data.createParkingLot as { id: string; parkingSlotsCount: number; availableSlots: number; entryPoints: { id: string }[] }
}

beforeEach(async () => {
  const tables = database.entityMetadatas.map((entity) => `"${entity.tableName}"`).join(", ")
  await database.query(`TRUNCATE ${tables} RESTART IDENTITY CASCADE`)
  cookie = ""
  await ok(register("operator"))
  const login = await post(
    'mutation { login(username: "operator", password: "correct horse battery") { errors { message } user { userId } } }'
  )
  expect(login.data.login.errors).toBeNull()
  cookie = login.setCookie?.split(";")[0] ?? ""
  expect(login.setCookie).toMatch(/HttpOnly/i)
})

it("only accepts POST", async () => {
  expect((await fetch(url)).status).toBe(405)
  expect((await fetch(url, { method: "OPTIONS" })).status).toBe(204)
})

it("closes registration after the first operator", async () => {
  expect((await post(register("second"))).errors).toHaveLength(1)
})

it("rejects a missing or tampered session", async () => {
  for (const session of ["", cookie.replace("=1.", "=2.")]) {
    const { errors } = await post("{ getParkingLots { id } }", session)
    expect(errors).toHaveLength(1)
  }
  expect((await ok("{ me { username } }")).me).toEqual({ username: "operator" })
})

it("counts slots per lot, with and without loading them", async () => {
  const first = await createLot()
  const second = await createLot()
  expect(first).toMatchObject({ parkingSlotsCount: 3, availableSlots: 3 })
  await ok(park(first.id, first.entryPoints[0]!.id, "ABC", 1))

  expect((await ok("{ getParkingLots { id parkingSlotsCount availableSlots } }")).getParkingLots).toEqual([
    { id: first.id, parkingSlotsCount: 3, availableSlots: 2 },
    { id: second.id, parkingSlotsCount: 3, availableSlots: 3 },
  ])
  const { getParkingLots } = await ok(
    "{ getParkingLots { availableSlots parkingSlots { isAvailable vehicle { plateNumber } entryPointDistances { entryPoint { name } } } } }"
  )
  expect(getParkingLots[0].availableSlots).toBe(2)
  expect(getParkingLots[0].parkingSlots).toHaveLength(3)
  expect(getParkingLots[0].parkingSlots[0].entryPointDistances).toHaveLength(3)
})

it("quotes and charges the same fee, then frees the slot", async () => {
  const lot = await createLot()
  const parked = await ok(park(lot.id, lot.entryPoints[0]!.id, "BIG", 3, "2026-01-01T00:00:00.000Z"))
  const { id, parkingSlot } = parked.park.vehicle
  expect(parkingSlot.type).toBe(3)
  const at = '"2026-01-02T01:00:00.000Z"' // 25 hours in a large slot
  expect((await ok(`{ getFeeToPay(id: ${id}, checkOutTime: ${at}) }`)).getFeeToPay).toBe(5100)
  const { unpark } = await ok(
    `mutation { unpark(args: { parkingSlotId: ${parkingSlot.id}, checkOutTime: ${at} }) { errorMessage vehicle { lastBillPaid } } }`
  )
  expect(unpark).toEqual({ errorMessage: null, vehicle: { lastBillPaid: 5100 } })
  expect((await ok("{ getParkingLots { availableSlots } }")).getParkingLots).toEqual([{ availableSlots: 3 }])
})

it("never gives two simultaneous vehicles the same slot", async () => {
  const lot = await createLot()
  const results = await Promise.all(
    ["A", "B", "C", "D", "E"].map((plate, index) =>
      ok(park(lot.id, lot.entryPoints[index % 3]!.id, plate, 1))
    )
  )
  const parked = results.filter((result) => result.park.vehicle)
  expect(parked).toHaveLength(3)
  expect(new Set(parked.map((result) => result.park.vehicle.parkingSlot.id)).size).toBe(3)
  const refused = results.filter((result) => !result.park.vehicle)
  expect(refused.map((result) => result.park.errorMessage)).toEqual([
    "No available parking slot.",
    "No available parking slot.",
  ])
})
