/**
 * Shell commands that set the laptop charge limit through UPower.
 *
 * UPower has no method for custom levels. It reads them from the udev hwdb
 * property CHARGE_LIMIT when it starts.
 */

/** Printed by {@link CHECK_COMMAND} as the directory name, e.g. `BAT0`. */
const BATTERY_NAME = /^[A-Za-z0-9_-]+$/

export const MIN_STOP = 40
export const MIN_GAP = 5

/**
 * Lists the batteries with a charge limit, and the levels in use. `-H` keeps
 * the path, which has the battery name, when there is only one file.
 */
export const CHECK_COMMAND =
  'grep -H . /sys/class/power_supply/*/charge_control_*_threshold'

export interface ChargeLevels {
  /** Charging starts below this level. `null` = the laptop has no start level. */
  start: number | null
  /** Charging stops at this level. */
  stop: number
}

/** The commands go to a root shell, so reject everything unexpected. */
function assertBattery(battery: string): void {
  if (!BATTERY_NAME.test(battery)) {
    throw new Error(
      'Use only letters, digits, "-" and "_" in the battery name.',
    )
  }
}

function assertLevels({ start, stop }: ChargeLevels): void {
  if (!Number.isInteger(stop) || stop < MIN_STOP || stop > 100) {
    throw new Error(`Stop level must be between ${MIN_STOP} and 100.`)
  }
  if (start === null) return
  if (!Number.isInteger(start) || start < 0 || start > stop - MIN_GAP) {
    throw new Error(`Start level must be between 0 and ${stop - MIN_GAP}.`)
  }
}

const hwdbFile = (battery: string) =>
  `/etc/udev/hwdb.d/62-charge-limit-${battery}.hwdb`

/** `&&` stops at the first error. It works in bash, zsh and fish 3+. */
const chain = (commands: string[]) => commands.join(' &&\n')

const reload = (battery: string) => [
  'sudo systemd-hwdb update',
  `sudo udevadm trigger --settle /sys/class/power_supply/${battery}`,
  'sudo systemctl restart upower.service',
]

/** Turn the limit on or off. Needs no root in a local session. */
export function toggleCommand(battery: string, enabled: boolean): string {
  assertBattery(battery)
  const device = `/org/freedesktop/UPower/devices/battery_${battery.replaceAll('-', '_')}`
  return `busctl call org.freedesktop.UPower ${device} org.freedesktop.UPower.Device EnableChargeThreshold b ${enabled}`
}

/** Save the levels, restart UPower, turn the limit on and print the result. */
export function setCommands(battery: string, levels: ChargeLevels): string {
  assertBattery(battery)
  assertLevels(levels)
  const limit = `${levels.start ?? '_'},${levels.stop}`
  return chain([
    toggleCommand(battery, false),
    `printf 'battery:${battery}:*:dmi:*\\n CHARGE_LIMIT=${limit}\\n' | sudo tee ${hwdbFile(battery)}`,
    ...reload(battery),
    toggleCommand(battery, true),
    `grep -H . /sys/class/power_supply/${battery}/charge_control_*_threshold`,
  ])
}

/** Remove the levels. The limit is off after this. */
export function resetCommands(battery: string): string {
  assertBattery(battery)
  return chain([
    toggleCommand(battery, false),
    `sudo rm -f ${hwdbFile(battery)}`,
    ...reload(battery),
  ])
}
