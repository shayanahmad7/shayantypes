export function parseResult(value) {
  if (!value || typeof value !== 'object') return null
  const { id, at, label, detail, wpm, accuracy, errors, seconds } = value
  if (
    typeof id !== 'string' ||
    !/^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i.test(
      id,
    )
  )
    return null
  if (!Number.isSafeInteger(at) || at < 0 || at > Date.now() + 300000)
    return null
  if (
    !['Pinky Lab', 'Typing test'].includes(label) ||
    typeof detail !== 'string' ||
    detail.length > 80
  )
    return null
  if (
    ![wpm, accuracy, errors].every((n) => Number.isSafeInteger(n) && n >= 0) ||
    accuracy > 100
  )
    return null
  if (!Number.isFinite(seconds) || seconds < 0 || seconds > 31536000)
    return null
  return { id, at, label, detail, wpm, accuracy, errors, seconds }
}
