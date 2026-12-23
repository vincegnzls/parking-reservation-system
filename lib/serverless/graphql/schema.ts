import "reflect-metadata"
import type { GraphQLSchema } from "graphql"
import { buildSchema } from "type-graphql"
import type { GraphQLContext } from "./context"
import { ParkingLotResolver } from "./resolvers/ParkingLotResolver"
import { UserResolver } from "./resolvers/UserResolver"
import { VehicleResolver } from "./resolvers/VehicleResolver"

/** The executable schema, shared by the API route, the tests and codegen. */
export function createSchema(): Promise<GraphQLSchema> {
  return buildSchema({
    resolvers: [UserResolver, ParkingLotResolver, VehicleResolver],
    authChecker: ({ context }: { context: GraphQLContext }) => Boolean(context.userId),
  })
}
