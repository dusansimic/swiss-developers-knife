import { describe, expect, it } from 'vitest'
import {
  CHECK_COMMAND,
  resetCommands,
  setCommands,
  toggleCommand,
} from '@/lib/charge-limit'

const DEVICE =
  'busctl call org.freedesktop.UPower /org/freedesktop/UPower/devices/battery_BAT0 org.freedesktop.UPower.Device EnableChargeThreshold b'

const NAME_ERROR = 'Use only letters, digits, "-" and "_" in the battery name.'

const BAD_NAMES = ['', 'BAT0; rm -rf /', "BAT0'", '../x', 'BAT0\n', 'BAT 0']

describe('CHECK_COMMAND', () => {
  it('shows the path when only one file matches', () => {
    expect(CHECK_COMMAND).toMatch(/^grep -H /)
  })
})

describe('setCommands', () => {
  it('builds the full chain for start and stop', () => {
    expect(setCommands('BAT0', { start: 60, stop: 85 })).toBe(
      [
        `${DEVICE} false`,
        "printf 'battery:BAT0:*:dmi:*\\n CHARGE_LIMIT=60,85\\n' | sudo tee /etc/udev/hwdb.d/62-charge-limit-BAT0.hwdb",
        'sudo systemd-hwdb update',
        'sudo udevadm trigger --settle /sys/class/power_supply/BAT0',
        'sudo systemctl restart upower.service',
        `${DEVICE} true`,
        'grep -H . /sys/class/power_supply/BAT0/charge_control_*_threshold',
      ].join(' &&\n'),
    )
  })

  it('writes "_" for the start level of a stop-only laptop', () => {
    expect(setCommands('BAT0', { start: null, stop: 80 })).toContain(
      'CHARGE_LIMIT=_,80\\n',
    )
  })

  it('keeps "-" in the file and sysfs paths, not in the D-Bus path', () => {
    const commands = setCommands('CMB-0', { start: 60, stop: 85 })
    expect(commands).toContain('/devices/battery_CMB_0 ')
    expect(commands).not.toContain('battery_CMB-0')
    expect(commands).toContain('/etc/udev/hwdb.d/62-charge-limit-CMB-0.hwdb')
    expect(commands).toContain('trigger --settle /sys/class/power_supply/CMB-0')
    expect(commands).toContain('grep -H . /sys/class/power_supply/CMB-0/')
    expect(commands).toContain("printf 'battery:CMB-0:*:dmi:*")
  })

  it.each([40, 100])('accepts stop %s', (stop) => {
    expect(() => setCommands('BAT0', { start: null, stop })).not.toThrow()
  })

  it.each([39, 101, Number.NaN, 80.5])('rejects stop %s', (stop) => {
    expect(() => setCommands('BAT0', { start: null, stop })).toThrow(
      'Stop level must be between 40 and 100.',
    )
  })

  it.each([0, 75])('accepts start %s with stop 80', (start) => {
    expect(() => setCommands('BAT0', { start, stop: 80 })).not.toThrow()
  })

  it.each([-1, 76, Number.NaN, 60.5])('rejects start %s', (start) => {
    expect(() => setCommands('BAT0', { start, stop: 80 })).toThrow(
      'Start level must be between 0 and 75.',
    )
  })
})

describe('toggleCommand', () => {
  it('turns the limit on and off', () => {
    expect(toggleCommand('BAT0', true)).toBe(`${DEVICE} true`)
    expect(toggleCommand('BAT0', false)).toBe(`${DEVICE} false`)
  })
})

describe('resetCommands', () => {
  it('turns the limit off, removes the file and reloads UPower', () => {
    expect(resetCommands('BAT0')).toBe(
      [
        `${DEVICE} false`,
        'sudo rm -f /etc/udev/hwdb.d/62-charge-limit-BAT0.hwdb',
        'sudo systemd-hwdb update',
        'sudo udevadm trigger --settle /sys/class/power_supply/BAT0',
        'sudo systemctl restart upower.service',
      ].join(' &&\n'),
    )
  })
})

describe('battery name', () => {
  it.each(BAD_NAMES)('rejects %j in all three functions', (name) => {
    expect(() => toggleCommand(name, true)).toThrow(NAME_ERROR)
    expect(() => setCommands(name, { start: 60, stop: 85 })).toThrow(NAME_ERROR)
    expect(() => resetCommands(name)).toThrow(NAME_ERROR)
  })
})
