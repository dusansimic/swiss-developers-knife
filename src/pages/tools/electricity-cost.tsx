import { RotateCcw } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  EPS_TARIFF,
  effectivePrice,
  energyPerPeriod,
  formatKWh,
  formatRSD,
  type Period,
  type PowerUnit,
  TARIFFS,
  type Tariff,
  toKW,
  ZONES,
  type Zone,
} from '@/lib/electricity'

const STORAGE_KEY = 'sdk:electricity-cost'

type Stored = { zone: Zone; tariff: Tariff; price: string | null }

const PERIODS: { id: Period; label: string }[] = [
  { id: 'week', label: 'Week' },
  { id: 'month', label: 'Month' },
  { id: 'year', label: 'Year' },
]

const DEFAULTS: Stored = { zone: 'green', tariff: 'single', price: null }

function isZone(v: unknown): v is Zone {
  return ZONES.some((z) => z.id === v)
}

function isTariff(v: unknown): v is Tariff {
  return TARIFFS.some((t) => t.id === v)
}

function loadStored(): Stored {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return DEFAULTS
    const data: unknown = JSON.parse(raw)
    if (typeof data !== 'object' || data === null) return DEFAULTS
    const { zone, tariff, price } = data as Record<string, unknown>
    const priceOk =
      typeof price === 'string' && price !== '' && Number(price) >= 0
    return {
      zone: isZone(zone) ? zone : DEFAULTS.zone,
      tariff: isTariff(tariff) ? tariff : DEFAULTS.tariff,
      price: priceOk ? price : null,
    }
  } catch {
    return DEFAULTS
  }
}

function percent(rate: number): string {
  return `${(rate * 100).toLocaleString('en-US')} %`
}

function isPowerUnit(v: unknown): v is PowerUnit {
  return v === 'W' || v === 'kW'
}

function formatDate(iso: string): string {
  const [y, m, d] = iso.split('-')
  return `${d}.${m}.${y}`
}

export function ElectricityCostTool() {
  const [initial] = useState(loadStored)
  const [power, setPower] = useState('100')
  const [unit, setUnit] = useState<PowerUnit>('W')
  const [hours, setHours] = useState('24')
  const [zone, setZone] = useState<Zone>(initial.zone)
  const [tariff, setTariff] = useState<Tariff>(initial.tariff)
  const [customPrice, setCustomPrice] = useState<string | null>(initial.price)

  const preset = effectivePrice(zone, tariff)
  const presetText = preset.toFixed(2)
  const priceText = customPrice ?? presetText
  const isPreset = customPrice === null || customPrice === presetText

  useEffect(() => {
    try {
      const data: Stored = { zone, tariff, price: customPrice }
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
    } catch {
      // Storage can be unavailable; the tool still works without it.
    }
  }, [zone, tariff, customPrice])

  const result = useMemo(() => {
    const p = power.trim() === '' ? Number.NaN : Number(power)
    const h = hours.trim() === '' ? Number.NaN : Number(hours)
    const pr = priceText.trim() === '' ? Number.NaN : Number(priceText)
    const errors: string[] = []
    if (Number.isNaN(p) || p < 0) errors.push('Power must be 0 or more.')
    if (Number.isNaN(h) || h < 0 || h > 24)
      errors.push('Hours per day must be between 0 and 24.')
    if (Number.isNaN(pr) || pr < 0) errors.push('Price must be 0 or more.')
    if (errors.length > 0) return { errors, rows: null }
    const energy = energyPerPeriod(toKW(p, unit), h)
    return {
      errors,
      rows: PERIODS.map(({ id, label }) => ({
        id,
        label,
        kwh: energy[id],
        cost: energy[id] * pr,
      })),
    }
  }, [power, unit, hours, priceText])

  function changeZone(value: string) {
    if (!isZone(value)) return
    setZone(value)
    setCustomPrice(null)
  }

  function changeTariff(value: string) {
    if (!isTariff(value)) return
    setTariff(value)
    setCustomPrice(null)
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Electricity Cost</h1>
        <p className="text-muted-foreground">
          Estimate energy use and cost of a device at Serbian (EPS) household
          prices.
        </p>
      </div>

      <div className="flex flex-wrap items-end gap-4">
        <div className="w-40 space-y-2">
          <Label htmlFor="ec-power">Power</Label>
          <Input
            id="ec-power"
            type="number"
            min={0}
            step="any"
            value={power}
            onChange={(e) => setPower(e.target.value)}
            className="font-mono"
          />
        </div>

        <div className="w-24 space-y-2">
          <Label htmlFor="ec-unit">Unit</Label>
          <Select
            value={unit}
            onValueChange={(v) => {
              if (isPowerUnit(v)) setUnit(v)
            }}
          >
            <SelectTrigger id="ec-unit" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="W">W</SelectItem>
              <SelectItem value="kW">kW</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="w-40 space-y-2">
          <Label htmlFor="ec-hours">Hours per day</Label>
          <Input
            id="ec-hours"
            type="number"
            min={0}
            max={24}
            step="any"
            value={hours}
            onChange={(e) => setHours(e.target.value)}
            className="font-mono"
          />
        </div>
      </div>

      <div className="space-y-3">
        <div className="flex flex-wrap items-end gap-4">
          <div className="w-56 space-y-2">
            <Label htmlFor="ec-zone">Zone</Label>
            <Select value={zone} onValueChange={changeZone}>
              <SelectTrigger id="ec-zone" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {ZONES.map((z) => (
                  <SelectItem key={z.id} value={z.id}>
                    {z.label} ({z.hint})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="w-56 space-y-2">
            <Label htmlFor="ec-tariff">Tariff</Label>
            <Select value={tariff} onValueChange={changeTariff}>
              <SelectTrigger id="ec-tariff" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {TARIFFS.map((t) => (
                  <SelectItem key={t.id} value={t.id}>
                    {t.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-end gap-2">
            <div className="w-44 space-y-2">
              <Label htmlFor="ec-price">Price per kWh (RSD)</Label>
              <Input
                id="ec-price"
                type="number"
                min={0}
                step="any"
                value={priceText}
                onChange={(e) => setCustomPrice(e.target.value)}
                className="font-mono"
              />
            </div>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setCustomPrice(null)}
              disabled={isPreset}
              aria-label="Reset price"
            >
              <RotateCcw className="h-4 w-4" />
            </Button>
          </div>
        </div>

        <p className="text-sm text-muted-foreground">
          Includes excise ({percent(EPS_TARIFF.exciseRate)}), VAT (
          {percent(EPS_TARIFF.vatRate)}) and per-kWh fees. Fixed monthly charges
          are not included. Zone depends on total household use. EPS tariff from{' '}
          {formatDate(EPS_TARIFF.effectiveFrom)} · checked{' '}
          {formatDate(EPS_TARIFF.checkedAt)} · Sources:{' '}
          {EPS_TARIFF.sources.map((s, i) => (
            <span key={s.url}>
              {i > 0 && ', '}
              <a
                href={s.url}
                target="_blank"
                rel="noreferrer"
                className="text-primary underline"
              >
                {s.label}
              </a>
            </span>
          ))}
        </p>
      </div>

      {result.errors.length > 0 && (
        <div className="space-y-1">
          {result.errors.map((e) => (
            <p key={e} className="text-sm text-destructive">
              {e}
            </p>
          ))}
        </div>
      )}

      {result.rows && (
        <div className="overflow-x-auto rounded-md border">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-left text-muted-foreground">
                <th className="px-4 py-2 font-medium">Period</th>
                <th className="px-4 py-2 text-right font-medium">
                  Energy (kWh)
                </th>
                <th className="px-4 py-2 text-right font-medium">Cost (RSD)</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {result.rows.map((row) => (
                <tr key={row.id}>
                  <td className="px-4 py-2">{row.label}</td>
                  <td className="px-4 py-2 text-right font-mono">
                    {formatKWh(row.kwh)}
                  </td>
                  <td className="px-4 py-2 text-right font-mono">
                    {formatRSD(row.cost)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
