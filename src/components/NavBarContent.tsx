import React from "react"
import { MoonIcon, SunIcon } from "@chakra-ui/icons"
import {
  Box,
  Heading,
  Flex,
  Button,
  useColorMode,
  Link,
} from "@chakra-ui/react"
import { useRouter } from "next/router"
import NextLink from "next/link"
import AddParkingLotModal from "./AddParkingLotModal"
import ParkModal from "./ParkModal"
import { useMutation } from "@apollo/client"
import { LOGOUT } from "../mutations"
import type { Operator } from "../types"

export interface NavBarProps {
  fetchParkingLots?: () => Promise<void>
  fetchParkingSlots?: () => Promise<void>
  me?: Operator
}

const NavBarContent = ({
  fetchParkingLots,
  fetchParkingSlots,
  me,
}: NavBarProps) => {
  const { colorMode, toggleColorMode } = useColorMode()
  const router = useRouter()
  const [logout, { client }] = useMutation(LOGOUT)

  const renderNavButtons = () => {
    const navButtons: React.ReactElement[] = []

    if (router.pathname === "/") {
      navButtons.push(
        <AddParkingLotModal fetchParkingLots={fetchParkingLots} key={0} />
      )
    } else if (router.pathname.includes("parking-lot")) {
      navButtons.push(
        <ParkModal fetchParkingSlots={fetchParkingSlots} key={1} />
      )
    }

    navButtons.push(
      <Button
        aria-label={colorMode === "light" ? "Use dark mode" : "Use light mode"}
        onClick={toggleColorMode}
        size="md"
        ml={2}
        mt={{ base: me ? 2 : 0, lg: 0 }}
        key={2}
      >
        {colorMode === "light" ? <MoonIcon /> : <SunIcon />}
      </Button>
    )

    if (me) {
      const onLogout = async () => {
        try {
          await logout()
        } catch (_) {
          // An expired session is already signed out; /login re-checks it.
        }
        // Do not leave this operator's data in the cache for the next one.
        await client.clearStore()
        await router.push("/login")
      }

      navButtons.push(
        <Button
          _hover={{ opacity: 0.8 }}
          bg="red.400"
          color="white"
          size="md"
          ml={2}
          mt={{ base: 2, lg: 0 }}
          onClick={onLogout}
          key={3}
        >
          Logout
        </Button>
      )
    }

    return navButtons
  }

  return (
    <>
      <Box>
        <Link
          as={NextLink}
          href="/"
          _hover={{ textDecoration: "none", opacity: 0.7 }}
          transition="0.4s"
        >
          <Heading size="lg">Slotwise</Heading>
        </Link>
      </Box>
      <Flex direction={{ base: "column", lg: "row" }}>
        {renderNavButtons()}
      </Flex>
    </>
  )
}

export default NavBarContent

