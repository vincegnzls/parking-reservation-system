import { Resolver, Mutation, Arg, Authorized, Query, Field, ObjectType, Ctx, Info } from "type-graphql"
import type { GraphQLResolveInfo } from "graphql"
import { isDomainError } from "../../domain/errors"
import { EntryPoint } from "../../entities/EntryPoint"
import { ParkingLot } from "../../entities/ParkingLot"
import { Vehicle } from "../../entities/Vehicle"
import { ParkArgs, ParkingLotArgs, UnparkArgs } from "../args/ParkingLotArgs"
import { countSlotsByLot } from "../../infrastructure/slotCounts"
import type { GraphQLContext } from "../context"
import { selectsField } from "../selection"

/**
 * Result of park and unpark. Business-rule failures (no free slot, invalid
 * times) come back as `errorMessage` so the UI can show them inline;
 * unexpected failures still surface as GraphQL errors.
 */
@ObjectType()
class ParkResponse {
  @Field({ nullable: true })
  errorMessage?: string

  @Field(() => Vehicle, { nullable: true })
  vehicle?: Vehicle | null
}

async function toParkResponse(
  context: GraphQLContext,
  command: () => Promise<number>
): Promise<ParkResponse> {
  let vehicleId: number
  try {
    vehicleId = await command()
  } catch (error) {
    if (isDomainError(error)) return { errorMessage: error.message }
    throw error
  }
  const vehicle = await context.dataSource.getRepository(Vehicle).findOne({
    where: { id: vehicleId },
    relations: { parkingSlot: true, lastEntryPoint: true },
  })
  return { vehicle }
}

@Resolver()
export class ParkingLotResolver {
  @Mutation(() => ParkingLot, { nullable: true })
  @Authorized()
  async createParkingLot(
    @Arg("args") { sCount, mCount, lCount, entryPointsCount }: ParkingLotArgs,
    @Ctx() context: GraphQLContext
  ): Promise<ParkingLot> {
    const id = await context.parking.createParkingLot({
      smallSlots: sCount,
      mediumSlots: mCount,
      largeSlots: lCount,
      entryPoints: entryPointsCount,
    })
    return context.dataSource.getRepository(ParkingLot).findOneOrFail({
      where: { id },
      relations: { parkingSlots: true, entryPoints: true },
    })
  }

  @Mutation(() => ParkResponse)
  @Authorized()
  park(@Arg("args") args: ParkArgs, @Ctx() context: GraphQLContext): Promise<ParkResponse> {
    return toParkResponse(context, () => context.parking.park(args))
  }

  @Mutation(() => ParkResponse)
  @Authorized()
  unpark(@Arg("args") args: UnparkArgs, @Ctx() context: GraphQLContext): Promise<ParkResponse> {
    return toParkResponse(context, () => context.parking.unpark(args))
  }

  /**
   * Slot totals are counted in SQL. The slots themselves (with vehicles and
   * distances) are only loaded when the query selects `parkingSlots`.
   */
  @Query(() => [ParkingLot], { nullable: true })
  @Authorized()
  async getParkingLots(
    @Ctx() context: GraphQLContext,
    @Info() info: GraphQLResolveInfo
  ): Promise<ParkingLot[]> {
    const lots = await context.dataSource.getRepository(ParkingLot).find({
      relations: selectsField(info, "parkingSlots")
        ? {
            parkingSlots: {
              vehicle: { lastEntryPoint: true },
              entryPointDistances: { entryPoint: true },
            },
          }
        : {},
      order: { id: "ASC" },
    })
    const counts = await countSlotsByLot(context.dataSource)
    for (const lot of lots) lot.slotCounts = counts.get(lot.id) ?? { total: 0, available: 0 }
    return lots
  }

  @Query(() => ParkingLot, { nullable: true })
  @Authorized()
  getParkingLotById(
    @Arg("id") id: number,
    @Ctx() context: GraphQLContext
  ): Promise<ParkingLot | null> {
    return context.dataSource.getRepository(ParkingLot).findOne({
      where: { id },
      relations: {
        entryPoints: true,
        parkingSlots: {
          vehicle: { lastEntryPoint: true },
          entryPointDistances: { entryPoint: true },
        },
      },
      order: {
        entryPoints: { name: "ASC" },
        parkingSlots: {
          id: "ASC",
          entryPointDistances: { entryPoint: { name: "ASC" } },
        },
      },
    })
  }

  @Query(() => [EntryPoint], { nullable: true })
  @Authorized()
  getEntryPointsById(
    @Arg("id") id: number,
    @Ctx() context: GraphQLContext
  ): Promise<EntryPoint[]> {
    return context.dataSource.getRepository(EntryPoint).find({
      where: { parkingLot: { id } },
      order: { name: "ASC" },
    })
  }
}
