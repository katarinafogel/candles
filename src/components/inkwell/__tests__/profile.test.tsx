import { ChakraProvider, defaultSystem } from '@chakra-ui/react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { InkwellProfileForm } from '../ProfileForm'
import { profileDisplayName, profileNameParts } from '../profileName'

describe('workshop profile', () => {
  it('opens old names without rewriting a name unless the fields actually change', () => {
    const original = '  Анна   де Луна  '
    expect(profileNameParts(original)).toEqual({ first: 'Анна', last: 'де Луна' })
    expect(profileDisplayName(original, { first: 'Анна', last: 'де Луна' })).toBe(original)
    expect(profileDisplayName(original, { first: ' Анна ', last: ' Фогель ' })).toBe('Анна Фогель')
    expect(profileNameParts('Ио')).toEqual({ first: 'Ио', last: '' })
    expect(profileDisplayName('Ио', { first: ' ', last: 'Фогель' })).toBeNull()
  })

  function form(avatar: string) {
    return renderToStaticMarkup(
      <ChakraProvider value={defaultSystem}>
        <InkwellProfileForm name={{ first: 'Анна', last: 'Фогель' }} avatar={avatar} email="profile@example.com"
          onNameChange={vi.fn()} onAvatarChange={vi.fn()} onCancel={vi.fn()} onSave={vi.fn()} busy={false} />
      </ChakraProvider>,
    )
  }

  it('uses two labeled name fields and shows the email as read-only text', () => {
    const html = form('🔮')
    expect(html).toMatch(/autocomplete="given-name"/i)
    expect(html).toMatch(/autocomplete="family-name"/i)
    expect(html).toContain('profile@example.com')
    expect(html.match(/<input\b/g)).toHaveLength(2)
    expect(html).toContain('type="submit"')
    expect(html).toContain('Отмена')
  })

  it('offers all 20 signs and hides reset when the draft has no sign', () => {
    const picked = form('🔮')
    expect(picked.match(/aria-pressed=/g)).toHaveLength(20)
    expect(picked.match(/aria-pressed="true"/g)).toHaveLength(1)
    expect(picked).toContain('Сбросить значок')
    const reset = form('')
    expect(reset).not.toContain('Сбросить значок')
    expect(reset).not.toContain('aria-pressed="true"')
  })
})
