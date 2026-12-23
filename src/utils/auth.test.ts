import type { GetServerSidePropsContext } from "next"
import { beforeEach, describe, expect, it, vi } from "vitest"
import client from "../../apollo-client"
import { withAuth, withoutAuth } from "./auth"

vi.mock("../../apollo-client", () => ({ default: { query: vi.fn() } }))

const query = vi.mocked(client.query)
const me = { userId: "1", firstName: "Ada", lastName: "Lovelace", username: "ada" }
const context = { req: { headers: { cookie: "parking_session=x" } } } as GetServerSidePropsContext
const answer = (operator: typeof me | null) =>
  query.mockResolvedValue({ data: { me: operator } } as Awaited<ReturnType<typeof client.query>>)

beforeEach(() => {
  query.mockReset()
})

describe("withAuth", () => {
  it("adds the operator to the page props and forwards the session cookie", async () => {
    answer(me)
    const page = withAuth(() => ({ props: { lot: 1 } }))
    expect(await page(context)).toEqual({ props: { lot: 1, me } })
    expect(query.mock.calls[0]?.[0].context).toEqual({ headers: { cookie: "parking_session=x" } })
  })

  it.each(["signed out", "API down"])("redirects to /login without loading the page: %s", async (why) => {
    if (why === "signed out") answer(null)
    else query.mockRejectedValue(new Error("fetch failed"))
    const loadPage = vi.fn(() => ({ props: {} }))
    expect(await withAuth(loadPage)(context)).toEqual({
      redirect: { destination: "/login", permanent: false },
    })
    expect(loadPage).not.toHaveBeenCalled()
  })
})

describe("withoutAuth", () => {
  it("sends signed-in operators home", async () => {
    answer(me)
    expect(await withoutAuth(() => ({ props: {} }))(context)).toEqual({
      redirect: { destination: "/", permanent: false },
    })
  })

  it("serves the page when the session cannot be verified", async () => {
    query.mockRejectedValue(new Error("fetch failed"))
    expect(await withoutAuth(() => ({ props: {} }))(context)).toEqual({ props: {} })
  })
})
