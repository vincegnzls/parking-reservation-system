import { ApolloServer } from "@apollo/server"
import type { GraphQLSchema } from "graphql"
import type { GraphQLContext } from "./context"
import { createFormatError, unexpectedErrorLogger } from "./errors"

export function createApolloServer(
  schema: GraphQLSchema,
  isProduction: boolean
): ApolloServer<GraphQLContext> {
  return new ApolloServer<GraphQLContext>({
    schema,
    introspection: !isProduction,
    csrfPrevention: true,
    formatError: createFormatError(isProduction),
    plugins: [unexpectedErrorLogger],
  })
}
