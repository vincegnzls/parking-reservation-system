import { Flex } from "@chakra-ui/react"
import NavBarContent from "./NavBarContent"
import type { NavBarProps } from "./NavBarContent"

const NavBar = (props: NavBarProps) => (
  <Flex
    justifyContent="space-between"
    width="100%"
    py={14}
    px={{ base: 12, md: 24, lg: 36 }}
  >
    <NavBarContent {...props} />
  </Flex>
)

export default NavBar
