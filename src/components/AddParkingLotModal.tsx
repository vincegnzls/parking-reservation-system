import { useMutation } from "@apollo/client"
import {
  useDisclosure,
  useToast,
  Button,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalCloseButton,
  ModalBody,
  ModalFooter,
  Flex,
  FormControl,
  FormLabel,
  Input,
} from "@chakra-ui/react"
import { Form, Formik } from "formik"
import { CREATE_PARKING_LOT } from "../mutations"

interface AddParkingLotModalProps {
  fetchParkingLots?: () => Promise<void>
}

const AddParkingLotModal = ({ fetchParkingLots }: AddParkingLotModalProps) => {
  const { isOpen, onOpen, onClose } = useDisclosure()
  const [createParkingLot] = useMutation(CREATE_PARKING_LOT)
  const toast = useToast()

  return (
    <>
      <Button
        _hover={{ opacity: 0.8 }}
        bg="#37b47e"
        color="white"
        size="md"
        onClick={onOpen}
      >
        Add Parking Lot
      </Button>

      <Modal isOpen={isOpen} onClose={onClose}>
        <ModalOverlay />
        <ModalContent>
          <Formik
            initialValues={{
              sCount: 1,
              mCount: 1,
              lCount: 1,
              entryPointsCount: 3,
            }}
            onSubmit={async (values) => {
              try {
                await createParkingLot({
                  variables: {
                    args: {
                      sCount: Number(values.sCount),
                      mCount: Number(values.mCount),
                      lCount: Number(values.lCount),
                      entryPointsCount: Number(values.entryPointsCount),
                    },
                  },
                })
              } catch (error) {
                toast({
                  title: "Could not create the parking lot",
                  description: error instanceof Error ? error.message : undefined,
                  status: "error",
                  duration: 9000,
                  isClosable: true,
                  position: "top",
                })
                return
              }

              if (fetchParkingLots) {
                await fetchParkingLots()
              }

              onClose()
            }}
          >
            {({ values, handleChange, isSubmitting }) => (
              <Form>
                <ModalHeader>Add Parking Lot</ModalHeader>
                <ModalCloseButton />
                <ModalBody>
                  <FormControl>
                    <FormLabel fontWeight="normal" mb={0}>Small Count:</FormLabel>
                    <Input
                      min={1}
                      max={20}
                      type="number"
                      name="sCount"
                      value={values.sCount}
                      onChange={handleChange}
                    />
                  </FormControl>
                  <FormControl mt={2}>
                    <FormLabel fontWeight="normal" mb={0}>Medium Count:</FormLabel>
                    <Input
                      min={1}
                      max={20}
                      type="number"
                      name="mCount"
                      value={values.mCount}
                      onChange={handleChange}
                    />
                  </FormControl>
                  <FormControl mt={2}>
                    <FormLabel fontWeight="normal" mb={0}>Large Count:</FormLabel>
                    <Input
                      min={1}
                      max={20}
                      type="number"
                      name="lCount"
                      value={values.lCount}
                      onChange={handleChange}
                    />
                  </FormControl>
                  <FormControl mt={2}>
                    <FormLabel fontWeight="normal" mb={0}>Number of Entry Points:</FormLabel>
                    <Input
                      min={3}
                      max={10}
                      type="number"
                      name="entryPointsCount"
                      value={values.entryPointsCount}
                      onChange={handleChange}
                    />
                  </FormControl>
                </ModalBody>

                <ModalFooter>
                  <Flex justifyContent="space-between" w="100%">
                    <Button
                      type="submit"
                      _hover={{ opacity: 0.8 }}
                      bg="#37b47e"
                      color="white"
                      isLoading={isSubmitting}
                    >
                      Save
                    </Button>
                    <Button colorScheme="blue" onClick={onClose}>
                      Close
                    </Button>
                  </Flex>
                </ModalFooter>
              </Form>
            )}
          </Formik>
        </ModalContent>
      </Modal>
    </>
  )
}

export default AddParkingLotModal
