import { Input } from "@chakra-ui/react"
import type { InputProps } from "@chakra-ui/react"
import { forwardRef } from "react"

/** Chakra-styled input for react-datepicker, which supplies the props. */
const CustomDateInput = forwardRef<HTMLInputElement, InputProps>((props, ref) => (
  <Input {...props} type="text" ref={ref} />
))

CustomDateInput.displayName = "CustomDateInput"

export default CustomDateInput
