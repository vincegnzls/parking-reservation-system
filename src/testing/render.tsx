import { ApolloClient, ApolloLink, ApolloProvider, InMemoryCache, Observable } from "@apollo/client"
import { ChakraProvider } from "@chakra-ui/react"
import { render } from "@testing-library/react"
import { GraphQLError } from "graphql"
import type { ReactElement } from "react"

type Variables = Record<string, unknown>
export type Handlers = Record<string, (variables: Variables) => unknown>

/**
 * Renders with an Apollo client that answers each operation from `handlers`,
 * keyed by operation name. A handler returns the `data`; if it throws, the
 * operation fails with a GraphQL error.
 */
export function renderWithApi(ui: ReactElement, handlers: Handlers) {
  const link = new ApolloLink(
    ({ operationName, variables }) =>
      new Observable((observer) => {
        const handler = handlers[operationName]
        if (!handler) throw new Error(`No handler for ${operationName}`)
        // Answer asynchronously, like a real request.
        const timer = setTimeout(() => {
          try {
            observer.next({ data: handler(variables) as Variables })
          } catch (error) {
            observer.next({ errors: [new GraphQLError((error as Error).message)] })
          }
          observer.complete()
        })
        return () => clearTimeout(timer)
      })
  )
  const client = new ApolloClient({ link, cache: new InMemoryCache() })
  return {
    client,
    ...render(
      <ApolloProvider client={client}>
        <ChakraProvider>{ui}</ChakraProvider>
      </ApolloProvider>
    ),
  }
}
