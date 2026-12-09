export const TYPE_STYLES = {
  Lab: {
    border: 'border-l-4 border-l-abes-maroon',
    badge: 'bg-abes-maroon/10 text-abes-maroon',
  },
  Workshop: {
    border: 'border-l-4 border-l-abes-maroon',
    badge: 'bg-abes-maroon/10 text-abes-maroon',
  },
  Elective: {
    border: 'border-l-4 border-l-abes-gold',
    badge: 'bg-abes-gold/20 text-abes-navy',
  },
  Skill: {
    border: 'border-l-4 border-l-abes-navy',
    badge: 'bg-abes-navy/10 text-abes-navy',
  },
  Theory: {
    border: 'border-l-4 border-l-abes-navy',
    badge: 'bg-abes-bg text-abes-navy',
  },
}

export function mergeConsecutiveSlots(slots) {
  const merged = []
  for (const slot of slots) {
    const prev = merged[merged.length - 1]
    const canMerge =
      prev &&
      slot.code &&
      prev.code === slot.code &&
      prev.type === slot.type &&
      prev.room === slot.room &&
      prev.faculty === slot.faculty

    if (canMerge) {
      const startTime = prev.time.split('-')[0].trim()
      const endTime = slot.time.split('-')[1]?.trim() || slot.time
      prev.endPeriod = slot.period
      prev.time = `${startTime}-${endTime}`
      prev.span += 1
    } else {
      merged.push({ ...slot, startPeriod: slot.period, endPeriod: slot.period, span: 1 })
    }
  }
  return merged
}

function parseMinutes(timeToken) {
  const normalized = timeToken.trim().replace(':', '.')
  const [rawHour, rawMin] = normalized.split('.').map(Number)
  if (Number.isNaN(rawHour) || Number.isNaN(rawMin)) return null
  const hour = rawHour < 8 ? rawHour + 12 : rawHour
  return hour * 60 + rawMin
}

export function isSlotLiveNow(timeRange, isToday) {
  if (!isToday || !timeRange?.includes('-')) return false
  const [startStr, endStr] = timeRange.split('-')
  const start = parseMinutes(startStr)
  const end = parseMinutes(endStr)
  if (start === null || end === null) return false
  const now = new Date()
  const current = now.getHours() * 60 + now.getMinutes()
  return current >= start && current < end
}
