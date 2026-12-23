import { gql } from "@apollo/client"
import type { TypedDocumentNode } from "@apollo/client"
import type {
  CreateParkingLotMutation,
  CreateParkingLotMutationVariables,
  ParkMutation,
  ParkMutationVariables,
  UnparkMutation,
  UnparkMutationVariables,
  LoginMutation,
  LoginMutationVariables,
  LogoutMutation,
  LogoutMutationVariables,
} from "../generated/graphql"

export const CREATE_PARKING_LOT: TypedDocumentNode<
  CreateParkingLotMutation,
  CreateParkingLotMutationVariables
> = gql`
  mutation CreateParkingLot($args: ParkingLotArgs!) {
    createParkingLot(args: $args) {
      id
      entryPointsCount
    }
  }
`
export const PARK: TypedDocumentNode<
  ParkMutation,
  ParkMutationVariables
> = gql`
  mutation Park($args: ParkArgs!) {
    park(args: $args) {
      errorMessage
      vehicle {
        id
        plateNumber
        size
        checkInTime
        checkOutTime
        lastBillPaid
        parkingSlot {
          id
          type
          isAvailable
        }
        totalContinuousBill
        isContinuousRate
      }
    }
  }
`

export const UNPARK: TypedDocumentNode<
  UnparkMutation,
  UnparkMutationVariables
> = gql`
  mutation Unpark($args: UnparkArgs!) {
    unpark(args: $args) {
      errorMessage
      vehicle {
        id
        plateNumber
        size
        checkInTime
        checkOutTime
        lastBillPaid
        parkingSlot {
          id
          type
          isAvailable
        }
        totalContinuousBill
        isContinuousRate
      }
    }
  }
`

export const LOGIN: TypedDocumentNode<
  LoginMutation,
  LoginMutationVariables
> = gql`
  mutation Login($password: String!, $username: String!) {
    login(password: $password, username: $username) {
      errors {
        field
        message
      }
      user {
        userId
      }
    }
  }
`
export const LOGOUT: TypedDocumentNode<
  LogoutMutation,
  LogoutMutationVariables
> = gql`
  mutation Logout {
    logout
  }
`
