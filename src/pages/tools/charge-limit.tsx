import { Copy } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  CHECK_COMMAND,
  type ChargeLevels,
  resetCommands,
  setCommands,
  toggleCommand,
} from '@/lib/charge-limit'

type Mode = 'both' | 'stop'

const TABS = [
  { id: 'set', label: 'Set levels' },
  { id: 'on', label: 'Limit on' },
  { id: 'off', label: 'Limit off' },
  { id: 'reset', label: 'Restore default' },
] as const

/** The error text that the library throws for these values, or `null`. */
function errorOf(build: () => unknown): string | null {
  try {
    build()
    return null
  } catch (error) {
    return error instanceof Error ? error.message : String(error)
  }
}

/** An empty field is not a number. `Number('')` alone gives 0. */
const toLevel = (value: string) => (value === '' ? Number.NaN : Number(value))

interface CommandBlockProps {
  command: string
  copyLabel: string
}

function CommandBlock({ command, copyLabel }: CommandBlockProps) {
  async function copy() {
    await navigator.clipboard.writeText(command)
    toast.success('Copied to clipboard')
  }

  return (
    <div className="space-y-2">
      <div className="flex justify-end">
        <Button
          variant="outline"
          size="sm"
          onClick={copy}
          aria-label={copyLabel}
        >
          <Copy className="mr-2 h-4 w-4" />
          Copy
        </Button>
      </div>
      <pre className="overflow-x-auto rounded-md border bg-card p-4 font-mono text-xs leading-relaxed">
        {command}
      </pre>
    </div>
  )
}

export function ChargeLimitTool() {
  const [battery, setBattery] = useState('BAT0')
  const [mode, setMode] = useState<Mode>('both')
  const [start, setStart] = useState('75')
  const [stop, setStop] = useState('80')

  const levels: ChargeLevels = {
    start: mode === 'both' ? toLevel(start) : null,
    stop: toLevel(stop),
  }

  // The library checks the values. A valid name isolates the level errors, and
  // no start level isolates the stop error.
  const batteryError = errorOf(() => toggleCommand(battery, true))
  const levelError = errorOf(() => setCommands('BAT0', levels))
  const stopInvalid =
    errorOf(() => setCommands('BAT0', { start: null, stop: levels.stop })) !==
    null
  const startInvalid = levelError !== null && !stopInvalid

  const commands = {
    set: batteryError || levelError ? null : setCommands(battery, levels),
    on: batteryError ? null : toggleCommand(battery, true),
    off: batteryError ? null : toggleCommand(battery, false),
    reset: batteryError ? null : resetCommands(battery),
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Charge Limit</h1>
        <p className="text-muted-foreground">
          Set the battery levels where a Linux laptop starts and stops charging.
          Needs UPower and systemd.
        </p>
      </div>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">1. Find your battery</h2>
        <CommandBlock command={CHECK_COMMAND} copyLabel="Copy check command" />
        <p className="text-sm text-muted-foreground">
          The name is the part after <code>power_supply</code>, for example
          BAT0. If there is no result, the laptop does not support levels.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">2. Select the levels</h2>
        <div className="flex flex-wrap items-end gap-4">
          <div className="w-32 space-y-2">
            <Label htmlFor="cl-battery">Battery</Label>
            <Input
              id="cl-battery"
              value={battery}
              onChange={(e) => setBattery(e.target.value)}
              spellCheck={false}
              autoComplete="off"
              autoCapitalize="off"
              className="font-mono"
              aria-invalid={batteryError !== null}
              aria-describedby={batteryError ? 'cl-battery-error' : undefined}
            />
          </div>

          <div className="w-44 space-y-2">
            <Label htmlFor="cl-mode">Levels</Label>
            <Select value={mode} onValueChange={(v) => setMode(v as Mode)}>
              <SelectTrigger id="cl-mode" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="both">Start and stop</SelectItem>
                <SelectItem value="stop">Stop only</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {mode === 'both' && (
            <div className="w-32 space-y-2">
              <Label htmlFor="cl-start">Start below (%)</Label>
              <Input
                id="cl-start"
                type="number"
                value={start}
                onChange={(e) => setStart(e.target.value)}
                aria-invalid={startInvalid}
                aria-describedby={startInvalid ? 'cl-level-error' : undefined}
              />
            </div>
          )}

          <div className="w-32 space-y-2">
            <Label htmlFor="cl-stop">Stop at (%)</Label>
            <Input
              id="cl-stop"
              type="number"
              value={stop}
              onChange={(e) => setStop(e.target.value)}
              aria-invalid={stopInvalid}
              aria-describedby={stopInvalid ? 'cl-level-error' : undefined}
            />
          </div>
        </div>
        {batteryError && (
          <p id="cl-battery-error" className="text-sm text-destructive">
            {batteryError}
          </p>
        )}
        {levelError && (
          <p id="cl-level-error" className="text-sm text-destructive">
            {levelError}
          </p>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">3. Run the commands</h2>
        <Tabs defaultValue="set">
          <TabsList className="grid w-full grid-cols-2 group-data-horizontal/tabs:h-auto sm:inline-flex sm:w-fit sm:group-data-horizontal/tabs:h-8">
            {TABS.map((tab) => (
              <TabsTrigger key={tab.id} value={tab.id} className="h-7">
                {tab.label}
              </TabsTrigger>
            ))}
          </TabsList>

          {TABS.map((tab) => {
            const command = commands[tab.id]
            return (
              <TabsContent key={tab.id} value={tab.id} className="space-y-2">
                {command === null ? (
                  <p className="text-muted-foreground">
                    Correct the values in step 2 to see the commands.
                  </p>
                ) : (
                  <>
                    <CommandBlock command={command} copyLabel="Copy commands" />
                    {tab.id === 'set' && (
                      <p className="text-muted-foreground">
                        {mode === 'both'
                          ? 'The last two lines show the levels in use. They must agree with your selection.'
                          : 'The last line shows the level in use. It must agree with your selection.'}
                      </p>
                    )}
                  </>
                )}
              </TabsContent>
            )
          })}
        </Tabs>
      </section>

      <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
        <li>
          Some laptops accept only some values, for example 80. If the last
          lines show other levels, the laptop changed or refused them.
        </li>
        <li>
          If they show 95 and 100, update UPower to 1.91.6. Version 1.91.5 has
          an error on some ThinkPads.
        </li>
        <li>"Restore default" removes the file and turns the limit off.</li>
        <li>
          If there are two batteries, do the steps for each one. UPower saves
          one on / off value for all batteries.
        </li>
      </ul>
    </div>
  )
}
