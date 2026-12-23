import { gql } from "@apollo/client"
import type { TypedDocumentNode } from "@apollo/client"
import type {
  MeQuery,
  MeQueryVariables,
  GetParkingLotsQuery,
  GetParkingLotsQueryVariables,
  GetParkingLotByIdQuery,
  GetParkingLotByIdQueryVariables,
  GetEntryPointsByIdQuery,
  GetEntryPointsByIdQueryVariables,
  GetVehicleByPlateNumberQuery,
  GetVehicleByPlateNumberQueryVariables,
  GetFeeToPayQuery,
  GetFeeToPayQueryVariables,
} from "../generated/graphql"

export const ME: TypedDocumentNode<
  MeQuery,
  MeQueryVariables
> = gql`
  query Me {
    me {
      userId
      firstName
      lastName
      username
    }
  }
`

export const GET_PARKING_LOTS: TypedDocumentNode<
  GetParkingLotsQuery,
  GetParkingLotsQueryVariables
> = gql`
  query GetParkingLots {
    getParkingLots {
      id
      entryPointsCount
      parkingSlotsCount
      availableSlots
    }
  }
`

export const GET_PARKING_LOT_BY_ID: TypedDocumentNode<
  GetParkingLotByIdQuery,
  GetParkingLotByIdQueryVariables
> = gql`
  query GetParkingLotById($getParkingLotByIdId: Float!) {
    getParkingLotById(id: $getParkingLotByIdId) {
      id
      parkingSlots {
        id
        type
        entryPointDistances {
          distance
          entryPoint {
            name
          }
        }
        vehicle {
          id
          plateNumber
          size
          checkInTime
          lastCheckInTime
          checkOutTime
          lastEntryPoint {
            id
            name
          }
          lastBillPaid
          isContinuousRate
          hoursParked
          totalContinuousBill
        }
      }
      entryPoints {
        name
      }
    }
  }
`

export const GET_ENTRY_POINTS_BY_ID: TypedDocumentNode<
  GetEntryPointsByIdQuery,
  GetEntryPointsByIdQueryVariables
> = gql`
  query GetEntryPointsById($id: Float!) {
    getEntryPointsById(id: $id) {
      id
      name
    }
  }
`

export const GET_VEHICLE_BY_PLATE_NUMBER: TypedDocumentNode<
  GetVehicleByPlateNumberQuery,
  GetVehicleByPlateNumberQueryVariables
> = gql`
  query GetVehicleByPlateNumber($plateNumber: String!) {
    getVehicleByPlateNumber(plateNumber: $plateNumber) {
      id
      size
      checkInTime
      lastCheckInTime
      checkOutTime
    }
  }
`

export const GET_FEE_TO_PAY: TypedDocumentNode<
  GetFeeToPayQuery,
  GetFeeToPayQueryVariables
> = gql`
  query GetFeeToPay($checkOutTime: DateTimeISO!, $id: Float!) {
    getFeeToPay(checkOutTime: $checkOutTime, id: $id)
  }
`
