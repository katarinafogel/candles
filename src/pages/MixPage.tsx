import { Button, Flex, IconButton, Stack, Text, Wrap } from '@chakra-ui/react'
import { useState } from 'react'
import { LuPencil, LuPlus, LuTrash2 } from 'react-icons/lu'
import { Link as RouterLink, useLocation, useParams } from 'react-router-dom'
import { MixRecipe } from '../components/MixRecipe'
import { MoldPicker } from '../components/MoldPicker'
import { confirmAction, Empty, IdBadge, Link, Modal, notify, PageHeader, Row, Section } from '@shared/components/ui'
import { fmtDate } from '@workshop-core/lib/calc'
import { holderStageLabel, isPlaster, plasterPurposes } from '@workshop-core/lib/labels'
import { sortMolds } from '@workshop-core/lib/selectors'
import { useAppDispatch, useData } from '../store'
import { actions, untouchedCast } from '@workshop-core/store/dataSlice'
import type { Holder } from '@workshop-core/types'

/** Forms poured into what is left of the batch: no stock is taken, the recipe is only copied. */
function AddFormsDialog({ mixId, onClose }: { mixId: string; onClose: () => void }) {
  const d = useData()
  const dispatch = useAppDispatch()
  const molds = sortMolds(d, Object.values(d.molds).filter((m) => !m.archived && isPlaster(m.purpose)))
  const [counts, setCounts] = useState<Record<string, number>>({})
  const ids = Object.entries(counts).flatMap(([id, n]) => Array<string>(n > 0 ? n : 0).fill(id))
  return (
    <Modal
      open
      onClose={onClose}
      title={`Добавить формы в замес ${mixId}`}
      footer={
        <Button
          disabled={!ids.length}
          onClick={() => {
            dispatch(actions.addMixForms({ id: mixId, moldIds: ids }))
            notify(`Добавлено изделий: ${ids.length}`)
            onClose()
          }}
        >
          Добавить · {ids.length}
        </Button>
      }
    >
      <Stack gap="3">
        <Text fontSize="sm" color="fg.muted">
          Долитые из остатка формы не меняют массы замеса и не списывают склад: изделия просто получают его рецепт.
        </Text>
        <MoldPicker molds={molds} kinds={plasterPurposes} counts={counts} onChange={setCounts} limitCopies showVolume={false} />
      </Stack>
    </Modal>
  )
}

export default function MixPage() {
  const { id = '' } = useParams()
  const loc = useLocation()
  const d = useData()
  const dispatch = useAppDispatch()
  const [adding, setAdding] = useState(false)
  const mix = d.mixes[id]

  const remove = async (h: Holder) => {
    if (!(await confirmAction(`Удалить ${h.id}? Он уйдёт из замеса, материалы на склад не вернутся.`))) return
    dispatch(actions.removeMixForm({ id: h.id }))
    notify('Форма убрана из замеса')
  }

  if (!mix) return <Empty>Замес {id} не найден</Empty>
  const back = (loc.state as { back?: string } | null)?.back ?? '/mixes'
  const holders = mix.holderIds.map((hid) => d.holders[hid]).filter((h): h is Holder => !!h)
  const cast = holders.filter((h) => h.stage === 'cast').length
  const defect = holders.filter((h) => h.stage === 'defect').length
  const counts = new Map<string, number>()
  for (const mid of mix.moldIds) counts.set(mid, (counts.get(mid) ?? 0) + 1)

  return (
    <>
      <PageHeader title={`Замес ${mix.id}`} back={back}>
        <Button asChild size="sm" variant="outline">
          <RouterLink to={`/mixes/${mix.id}/edit`}>
            <LuPencil /> Редактировать
          </RouterLink>
        </Button>
      </PageHeader>

      <Section title="Замес">
        <Row label="Дата">{fmtDate(mix.date)}</Row>
        <Row label="Формы">
          {counts.size ? (
            <Wrap gap="2">
              {[...counts].map(([mid, n]) => (
                <Link key={mid} to={`/molds/${mid}`}>
                  {d.molds[mid]?.name ?? 'форма?'}
                  {n > 1 ? ` ×${n}` : ''}
                </Link>
              ))}
            </Wrap>
          ) : (
            '—'
          )}
        </Row>
        <MixRecipe mix={mix} variant="table" />
      </Section>

      <Section
        title="Изделия"
        actions={
          <Button size="xs" onClick={() => setAdding(true)}>
            <LuPlus /> Добавить формы
          </Button>
        }
      >
        <Text fontSize="sm" color="fg.muted" mb="2">
          всего {holders.length} · залито {cast} · брак {defect}
        </Text>
        {!holders.length && <Text color="fg.subtle" fontSize="sm">Ни одного изделия здесь не осталось.</Text>}
        <Stack gap="1">
          {holders.map((h) => (
            <Flex key={h.id} align="center" gap="3" py="1.5" px="2" borderWidth="1px" borderColor="border" borderRadius="l2">
              <IdBadge id={h.id} to={`/holders/${h.id}`} state={{ back: `/mixes/${mix.id}` }} />
              <Text flex="1" minW="0" truncate>
                {d.molds[h.moldId]?.name ?? 'форма?'}
              </Text>
              <Text fontSize="sm" color={h.stage === 'defect' ? 'red.400' : 'fg.muted'}>
                {holderStageLabel[h.stage]}
              </Text>
              {untouchedCast(h) && (
                <IconButton size="xs" variant="ghost" colorPalette="red" aria-label={`Удалить ${h.id}`} onClick={() => remove(h)}>
                  <LuTrash2 />
                </IconButton>
              )}
            </Flex>
          ))}
        </Stack>
      </Section>

      {adding && <AddFormsDialog mixId={mix.id} onClose={() => setAdding(false)} />}
    </>
  )
}
