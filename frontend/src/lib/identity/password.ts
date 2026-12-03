export const passwordMinimum = 12;
export const passwordMaximumBytes = 512;

export function passwordRequirements(value: string) {
  return {
    minimum: value.length >= passwordMinimum,
    maximum: new TextEncoder().encode(value).length <= passwordMaximumBytes,
  };
}
