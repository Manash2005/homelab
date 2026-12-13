/** An error whose message is safe and useful to show to the client. */
export const httpError = (status: number, message: string) => Object.assign(new Error(message), { status, expose: true })

export function parseInteger(value: unknown, name: string, fallback: number, max: number) {
  if (value === undefined) return fallback
  const number = Number(value)
  if (!Number.isInteger(number) || number < 1 || number > max) {
    throw httpError(400, `${name} must be a whole number from 1 to ${max}`)
  }
  return number
}

export function parseChoice<T extends string>(value: unknown, name: string, choices: readonly T[]) {
  if (!choices.includes(value as T)) throw httpError(400, `${name} must be one of: ${choices.join(', ')}`)
  return value as T
}
