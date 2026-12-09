// Static mirror of src/lib/tools.ts. Keep in sync when a tool is added.
// `heading` is the page's own <h1> text, which can differ from the nav name.
export const tools = [
  { id: 'base64', name: 'Base64', path: '/tools/base64', heading: 'Base64' },
  { id: 'base62', name: 'Base62', path: '/tools/base62', heading: 'Base62' },
  {
    id: 'base-converter',
    name: 'Base Converter',
    path: '/tools/base-converter',
    heading: 'Base Converter',
  },
  {
    id: 'float-converter',
    name: 'Float Converter',
    path: '/tools/float-converter',
    heading: 'Float Converter',
  },
  {
    id: 'ipv4-subnet',
    name: 'IPv4 Subnet',
    path: '/tools/ipv4-subnet',
    heading: 'IPv4 Subnet Calculator',
  },
  {
    id: 'ipv6-subnet',
    name: 'IPv6 Subnet',
    path: '/tools/ipv6-subnet',
    heading: 'IPv6 Subnet Calculator',
  },
  {
    id: 'phonetic',
    name: 'Phonetic Alphabet',
    path: '/tools/phonetic',
    heading: 'Phonetic Alphabet',
  },
  { id: 'uuid', name: 'UUID', path: '/tools/uuid', heading: 'UUID Generator' },
  {
    id: 'random-bytes',
    name: 'Random Bytes',
    path: '/tools/random-bytes',
    heading: 'Random Bytes',
  },
  {
    id: 'adjective-animal',
    name: 'Adjective Animal',
    path: '/tools/adjective-animal',
    heading: 'Adjective Animal',
  },
  {
    id: 'schedule',
    name: 'Cron / systemd',
    path: '/tools/schedule',
    heading: 'Schedule Converter',
  },
  {
    id: 'rf-channel',
    name: 'RF Channel',
    path: '/tools/rf-channel',
    heading: 'RF Channel Plan',
  },
  {
    id: 'hashing',
    name: 'Hashing',
    path: '/tools/hashing',
    heading: 'Hashing',
  },
  {
    id: 'format-converter',
    name: 'JSON / YAML / TOML',
    path: '/tools/format-converter',
    heading: 'Format Converter',
  },
  {
    id: 'docker-compose',
    name: 'Docker Compose',
    path: '/tools/docker-compose',
    heading: 'Docker Compose Diagram',
  },
  {
    id: 'voting',
    name: 'Preferential Voting',
    path: '/tools/voting',
    heading: 'Preferential Voting',
  },
  {
    id: 'unit-converter',
    name: 'Unit Converter',
    path: '/tools/unit-converter',
    heading: 'Unit Converter',
  },
  {
    id: 'licenses',
    name: 'Licenses',
    path: '/tools/licenses',
    heading: 'Licenses',
  },
  {
    id: 'vcard',
    name: 'vCard',
    path: '/tools/vcard',
    heading: 'vCard Generator',
  },
  {
    id: 'electricity-cost',
    name: 'Electricity Cost',
    path: '/tools/electricity-cost',
    heading: 'Electricity Cost',
  },
] as const
