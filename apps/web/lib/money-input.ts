// Money is typed in whole Colombian pesos. Dots and commas are only ever thousands
// separators here: a native number input reads "50.000" as 50, which silently
// stores the wrong amount, so every money field keeps digits only.

function digitsOnly(raw: string): string {
  return raw.replace(/\D/g, "").replace(/^0+(?=\d)/, "");
}

export function parsePesosInput(raw: string): number | null {
  const digits = digitsOnly(raw);
  return digits === "" ? null : Number(digits);
}

export function formatPesosInput(raw: string): string {
  const digits = digitsOnly(raw);
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}
