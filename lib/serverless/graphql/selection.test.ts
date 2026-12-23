import { buildSchema, graphql } from "graphql"
import type { GraphQLResolveInfo } from "graphql"
import { expect, it } from "vitest"
import { selectsField } from "./selection"

const schema = buildSchema("type Lot { id: ID, slots: [ID] } type Query { lots: Lot }")

async function selects(source: string): Promise<boolean> {
  let result = false
  const { errors } = await graphql({
    schema,
    source,
    rootValue: {
      lots: (_args: unknown, _context: unknown, info: GraphQLResolveInfo) => {
        result = selectsField(info, "slots")
        return {}
      },
    },
  })
  expect(errors).toBeUndefined()
  return result
}

it.each([
  ["{ lots { id } }", false],
  ["{ lots { id slots } }", true],
  ["{ lots { mine: slots } }", true],
  ["{ lots { slots: id } }", false],
  ["{ lots { ... on Lot { slots } } }", true],
  ["{ lots { ...A } } fragment A on Lot { ...B } fragment B on Lot { slots }", true],
])("%s -> %s", async (source, expected) => {
  expect(await selects(source)).toBe(expected)
})
