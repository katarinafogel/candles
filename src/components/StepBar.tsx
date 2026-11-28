import { Button, HStack, Text } from '@chakra-ui/react'

/**
 * Steps of a wizard: the current one is filled in, a passed one opens on tap, a later one
 * stays locked, because only «Далее» proves the previous step is filled.
 */
export function StepBar({ names, current, open, onGo }: { names: string[]; current: number; open: number; onGo: (i: number) => void }) {
  return (
    <HStack gap="2" wrap="wrap" mb="4">
      {names.map((n, i) => {
        const here = i === current
        return (
          <Button
            key={n}
            size="sm"
            variant={here ? 'solid' : 'outline'}
            colorPalette={here ? 'ember' : undefined}
            borderRadius="full"
            disabled={i > open}
            onClick={() => onGo(i)}
            aria-current={here ? 'step' : undefined}
          >
            <Text as="span" mr="1.5" opacity="0.7">
              {i + 1}.
            </Text>
            {n}
          </Button>
        )
      })}
    </HStack>
  )
}
