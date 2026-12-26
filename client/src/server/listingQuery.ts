/** Numbers from the address bar; anything that is not a number is ignored. */
export function optionalNumber(value: string | undefined): number | undefined {
  const number = value ? Number(value) : NaN;
  return Number.isFinite(number) ? number : undefined;
}

export const pageNumber = (value: string | undefined): number => Math.max(1, Math.floor(optionalNumber(value) ?? 1));
