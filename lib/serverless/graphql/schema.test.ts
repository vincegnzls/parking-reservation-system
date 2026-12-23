import { lexicographicSortSchema, printSchema } from "graphql"
import { expect, it } from "vitest"
import { createSchema } from "./schema"

// After an intended API change: yarn vitest run --project server -u && yarn codegen
it("matches the committed schema.graphql that client types are generated from", async () => {
  const schema = lexicographicSortSchema(await createSchema())
  await expect(`${printSchema(schema)}\n`).toMatchFileSnapshot("../../../schema.graphql")
})
