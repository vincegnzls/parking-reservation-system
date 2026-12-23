import { createRequire } from "node:module"
import { defineConfig } from "vitest/config"

// TypeGraphQL and TypeORM read types from decorator metadata.
const oxc = { decorator: { legacy: true, emitDecoratorMetadata: true } }

// Vite would pick the ES module build of graphql while TypeGraphQL requires the
// CommonJS one, and `instanceof GraphQLError` fails between the two copies.
const resolve = {
  alias: [{ find: /^graphql$/, replacement: createRequire(import.meta.url).resolve("graphql") }],
}

export default defineConfig({
  test: {
    projects: [
      {
        oxc,
        resolve,
        test: {
          name: "server",
          environment: "node",
          include: ["lib/**/*.test.ts"],
          exclude: ["**/*.integration.test.ts"],
        },
      },
      {
        oxc: { ...oxc, jsx: { runtime: "automatic" } },
        test: {
          name: "ui",
          environment: "jsdom",
          include: ["src/**/*.test.{ts,tsx}"],
          setupFiles: ["src/testing/setup.ts"],
        },
      },
      {
        // Needs PostgreSQL: see "Testing" in the README.
        oxc,
        resolve,
        test: {
          name: "integration",
          environment: "node",
          include: ["lib/**/*.integration.test.ts"],
          fileParallelism: false,
        },
      },
    ],
  },
})
