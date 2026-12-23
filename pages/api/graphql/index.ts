import "reflect-metadata"
import { startServerAndCreateNextHandler } from "@as-integrations/next"
import type { NextApiRequest, NextApiResponse } from "next"

import { ParkingService } from "../../../lib/serverless/application/ParkingService"
import { serverConfig } from "../../../lib/serverless/config"
import type { GraphQLContext } from "../../../lib/serverless/graphql/context"
import { createSchema } from "../../../lib/serverless/graphql/schema"
import { createApolloServer } from "../../../lib/serverless/graphql/server"
import { getDataSource } from "../../../lib/serverless/infrastructure/dataSource"
import { TypeOrmUnitOfWork } from "../../../lib/serverless/infrastructure/TypeOrmParkingStore"
import { getSessionUserId } from "../../../lib/serverless/utils/security"

// NODE_ENV is fixed by Next.js at build time; the rest of the server
// configuration is validated on the first request (lib/serverless/config.ts).
const isProduction = process.env.NODE_ENV === "production"

const apolloServer = createApolloServer(await createSchema(), isProduction)

const graphqlHandler = startServerAndCreateNextHandler<NextApiRequest, GraphQLContext>(
  apolloServer,
  {
    context: async (req, res) => {
      serverConfig() // Fails fast, listing every invalid variable at once.
      const dataSource = await getDataSource()
      return {
        req,
        res,
        userId: await getSessionUserId(req, res),
        dataSource,
        parking: new ParkingService(new TypeOrmUnitOfWork(dataSource)),
      }
    },
  }
)

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method === "OPTIONS") {
    res.setHeader("Allow", "POST, OPTIONS")
    return res.status(204).end()
  }

  if (req.method !== "POST") {
    res.setHeader("Allow", "POST, OPTIONS")
    return res.status(405).send("Method not allowed")
  }

  return graphqlHandler(req, res)
}
