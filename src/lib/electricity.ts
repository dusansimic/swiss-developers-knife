export type Zone = 'green' | 'blue' | 'red'
export type Tariff = 'single' | 'day' | 'night'
export type PowerUnit = 'W' | 'kW'

/**
 * EPS regulated household tariff (garantovano snabdevanje, domaćinstva).
 *
 * Sources:
 * - https://www.eps.rs/lat/Stranice/Garantovano/Domacinstvo/cene.aspx
 * - https://www.epskalkulator.rs/
 * - https://ceneizakon.rs/cena-struje-u-srbiji-2026/
 *
 * Checked on 2026-12-09. Tariff in effect since 2025-10-01.
 * Note: on 30.11.2026 EPS asked AERS for a +21.8 % household price increase.
 * It was not approved at the check time. Update this one constant when it is.
 *
 * Energy prices are in RSD/kWh, without excise and VAT.
 */
export const EPS_TARIFF = {
  effectiveFrom: '2025-10-01',
  checkedAt: '2026-12-09',
  sources: [
    {
      label: 'eps.rs',
      url: 'https://www.eps.rs/lat/Stranice/Garantovano/Domacinstvo/cene.aspx',
    },
    { label: 'epskalkulator.rs', url: 'https://www.epskalkulator.rs/' },
    {
      label: 'ceneizakon.rs',
      url: 'https://ceneizakon.rs/cena-struje-u-srbiji-2026/',
    },
  ],
  energy: {
    green: { single: 8.4119, day: 9.6136, night: 2.4034 },
    blue: { single: 12.6178, day: 14.4203, night: 3.6051 },
    red: { single: 25.2356, day: 28.8407, night: 7.2102 },
  } satisfies Record<Zone, Record<Tariff, number>>,
  zoneLimitsKWh: { green: 350, blue: 1200 },
  feesPerKWh: { renewables: 0.801, efficiency: 0.015 },
  exciseRate: 0.075,
  vatRate: 0.2,
} as const

export const ZONES: { id: Zone; label: string; hint: string }[] = [
  { id: 'green', label: 'Green', hint: 'up to 350 kWh/month' },
  { id: 'blue', label: 'Blue', hint: '351–1200 kWh/month' },
  { id: 'red', label: 'Red', hint: 'over 1200 kWh/month' },
]

export const TARIFFS: { id: Tariff; label: string; hint: string }[] = [
  { id: 'single', label: 'Single', hint: 'one price all day' },
  { id: 'day', label: 'Dual – day (VT)', hint: 'expensive hours (VT)' },
  { id: 'night', label: 'Dual – night (NT)', hint: 'cheap hours (NT)' },
]

/** Price per kWh in RSD including per-kWh fees, excise and VAT (unrounded). */
export function effectivePrice(zone: Zone, tariff: Tariff): number {
  const { energy, feesPerKWh, exciseRate, vatRate } = EPS_TARIFF
  const base =
    energy[zone][tariff] + feesPerKWh.renewables + feesPerKWh.efficiency
  return base * (1 + exciseRate) * (1 + vatRate)
}

export const DAYS_PER_PERIOD = { week: 7, month: 365 / 12, year: 365 } as const

export type Period = keyof typeof DAYS_PER_PERIOD

/** Energy in kWh used by a device in each period. */
export function energyPerPeriod(
  powerKW: number,
  hoursPerDay: number,
): Record<Period, number> {
  const daily = powerKW * hoursPerDay
  return {
    week: daily * DAYS_PER_PERIOD.week,
    month: daily * DAYS_PER_PERIOD.month,
    year: daily * DAYS_PER_PERIOD.year,
  }
}

export function toKW(value: number, unit: PowerUnit): number {
  return unit === 'W' ? value / 1000 : value
}

const numberFormat = new Intl.NumberFormat('sr-Latn-RS', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

export function formatKWh(n: number): string {
  return numberFormat.format(n)
}

export function formatRSD(n: number): string {
  return numberFormat.format(n)
}
