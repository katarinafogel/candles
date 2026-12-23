export interface ProfileNameParts {
  first: string
  last: string
}

// Profiles already store one display name, also used by the public review flow.
// Treat the first word as the given name and keep the entire remainder together.
export function profileNameParts(display: string): ProfileNameParts {
  const name = display.trim()
  const boundary = name.search(/\s/u)
  return boundary < 0 ? { first: name, last: '' } : {
    first: name.slice(0, boundary),
    last: name.slice(boundary).trim(),
  }
}

export function profileDisplayName(original: string, draft: ProfileNameParts): string | null {
  const first = draft.first.trim()
  const last = draft.last.trim()
  if (!first) return null
  const before = profileNameParts(original)
  if (first === before.first && last === before.last) return original
  return [first, last].filter(Boolean).join(' ')
}
