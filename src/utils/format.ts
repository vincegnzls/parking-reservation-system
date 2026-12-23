import moment from "moment"
import type { LoginMutation } from "../generated/graphql"

export const currencyFormat = (x: number) =>
  x.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ",")

export const formatDateTime = (value: string) => moment(value).format("MMM D, YYYY, h:mm A")

/** The current time, or `earliest` when that is still ahead of the clock. */
export const nowOrLater = (earliest?: string | null): Date => {
  const now = new Date()
  const bound = earliest ? new Date(earliest) : now
  return bound > now ? bound : now
}

type FieldErrors = NonNullable<LoginMutation["login"]["errors"]>

export const toErrorMap = (errors: FieldErrors): Record<string, string> =>
  Object.fromEntries(errors.map(({ field, message }) => [field, message]))
