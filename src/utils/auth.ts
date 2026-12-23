import type {
  GetServerSideProps,
  GetServerSidePropsContext,
  GetServerSidePropsResult,
} from "next"
import client from "../../apollo-client"
import { ME } from "../queries"
import type { Operator } from "../types"

type PageProps = Record<string, unknown>
type LoadPage<P> = (
  context: GetServerSidePropsContext
) => GetServerSidePropsResult<P> | Promise<GetServerSidePropsResult<P>>

export interface AuthenticatedPageProps {
  me: Operator
}

const redirectTo = (destination: string) => ({
  redirect: { destination, permanent: false },
})

/** The signed-in operator, or null when signed out or the API is unreachable. */
async function fetchOperator(context: GetServerSidePropsContext): Promise<Operator | null> {
  try {
    const { data } = await client.query({
      query: ME,
      fetchPolicy: "no-cache",
      context: { headers: { cookie: context.req.headers.cookie ?? "" } },
    })
    return data.me ?? null
  } catch (_) {
    return null
  }
}

/** Serves the page to signed-in operators and sends everyone else to /login. */
export function withAuth<P extends PageProps>(
  loadPage: LoadPage<P>
): GetServerSideProps<P & AuthenticatedPageProps> {
  return async (context) => {
    const me = await fetchOperator(context)
    if (!me) return redirectTo("/login")

    const result = await loadPage(context)
    if (!("props" in result)) return result
    return { props: { ...(await result.props), me } }
  }
}

/** Serves the page to signed-out visitors and sends operators to the home page. */
export function withoutAuth<P extends PageProps>(loadPage: LoadPage<P>): GetServerSideProps<P> {
  return async (context) => {
    if (await fetchOperator(context)) return redirectTo("/")
    return loadPage(context)
  }
}
