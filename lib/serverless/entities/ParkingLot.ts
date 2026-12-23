import { ObjectType, Field, ID } from "type-graphql"
import {
  Entity,
  PrimaryGeneratedColumn,
  OneToMany,
  Relation,
  Column,
} from "typeorm"
import type { SlotCounts } from "../infrastructure/slotCounts"
import { EntryPoint } from "./EntryPoint"
import { ParkingSlot } from "./ParkingSlot"
import { Vehicle } from "./Vehicle"

@ObjectType()
@Entity()
export class ParkingLot {
  @Field(() => ID)
  @PrimaryGeneratedColumn()
  id!: number

  @Field(() => [ParkingSlot])
  @OneToMany(() => ParkingSlot, (parkingSlot) => parkingSlot.parkingLot, {
    cascade: true,
  })
  parkingSlots!: Relation<ParkingSlot>[]

  @Field(() => [EntryPoint])
  @OneToMany(() => EntryPoint, (entryPoint) => entryPoint.parkingLot, {
    cascade: true,
  })
  entryPoints!: Relation<EntryPoint>[]

  @Field(() => [Vehicle], { nullable: true })
  @OneToMany(() => Vehicle, (vehicle) => vehicle.lastParkingLot, {
    nullable: true,
    cascade: true,
  })
  vehicleLastParked?: Relation<Vehicle>[] | null

  @Field(() => Number)
  @Column("integer")
  entryPointsCount!: number

  /** Set by queries that count slots in SQL instead of loading them. */
  slotCounts?: SlotCounts

  @Field(() => Number)
  parkingSlotsCount(): number {
    return this.slotCounts?.total ?? this.parkingSlots.length
  }

  @Field(() => Number)
  availableSlots(): number {
    return (
      this.slotCounts?.available ??
      this.parkingSlots.filter((parkingSlot) => parkingSlot.isAvailable).length
    )
  }
}
