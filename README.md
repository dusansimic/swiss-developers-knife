# Swiss Developers Knife

> a weird tool by a weird guy for weird people

A client-side React SPA hosting small tools useful for developers. Each tool is
a self-contained page; a left sidebar lists them all.

## Stack

- **React 19** + **TypeScript** (strict)
- **Vite** build tooling
- **React Router** (client-side routing)
- **Tailwind CSS v4** + **shadcn/ui** components
- **Biome** for formatting & linting
- **mise** for tool versions, environment and tasks (Node, pnpm)
- **Husky** + **lint-staged** pre-commit hooks
- Burgundy light & dark themes

## Getting started

Install [mise](https://mise.jdx.dev/), then run:

```bash
mise install
mise run dev
```

`mise install` installs Node and pnpm in the versions from `mise.toml`.
`mise run dev` installs the packages and starts the dev server.

## Tasks

Run tasks with `mise run <task>`. Use `mise tasks ls` to see all of them.

| Task                    | Description                     |
| ----------------------- | ------------------------------- |
| `mise run install`      | Install packages with pnpm      |
| `mise run dev`          | Start the dev server            |
| `mise run build`        | Type-check and build to `dist/` |
| `mise run preview`      | Preview the production build    |
| `mise run lint`         | Biome check (no writes)         |
| `mise run check`        | Biome check + auto-fix          |
| `mise run format`       | Biome format (write)            |
| `mise run ci`           | Lint, build and test (as in CI) |
| `mise run test`         | Unit and integration tests      |
| `mise run test:unit`    | Unit tests only                 |
| `mise run test:integration` | Integration tests only      |
| `mise run test:watch`   | Tests in watch mode             |
| `mise run test:coverage`| Tests with coverage report      |
| `mise run e2e:install`  | Install Playwright Chromium     |
| `mise run test:e2e`     | Playwright e2e tests            |
| `mise run ports`        | Show the URLs for this worktree |
| `mise run words:verify` | Verify Serbian words            |

The `pnpm` scripts (`pnpm dev`, `pnpm build`, `pnpm lint`, ...) still exist
and work. The mise tasks call them.

## Ports and worktrees

Each worktree gets its own ports, so several worktrees can run at the same
time. The ports come from a hash of the project path (a block of 100 ports
between 20000 and 64900):

| Variable         | Use                  |
| ---------------- | -------------------- |
| `DEV_PORT`       | Vite dev server      |
| `PREVIEW_PORT`   | Vite preview         |
| `E2E_PORT`       | Playwright web server |
| `CONTAINER_PORT` | nginx container      |

Run `mise run ports` to see the URLs for the current worktree.

To use other values, create `mise.local.toml` (it is ignored by git):

```toml
[env]
DEV_PORT = "5173"
```

## Testing

- **Unit tests** (`src/**/*.test.ts`) run in Node with Vitest.
- **Integration tests** (`src/**/*.test.tsx`) run in jsdom with Testing Library.
  Use `renderWithProviders` from `src/test/render.tsx`.
- **E2E tests** (`e2e/*.spec.ts`) run in Chromium with Playwright against the
  production build.

Run `mise run test` for unit and integration tests. For e2e, run
`mise run e2e:install` one time, then `mise run test:e2e`. Coverage output goes
to `coverage/`. Test runs leave two CPU cores free.

## Container

The site can run in an nginx container. The default engine is podman.

| Task                       | Description                            |
| -------------------------- | -------------------------------------- |
| `mise run container:build` | Build the site and the image           |
| `mise run container:up`    | Run the container on `$CONTAINER_PORT` |
| `mise run container:down`  | Stop and remove the container          |
| `mise run container:logs`  | Follow the container logs              |

To use Docker, set `CONTAINER_ENGINE = "docker"` in `mise.local.toml`.

## Adding a tool

1. Create `src/pages/tools/<tool>.tsx`.
2. Add one entry to the `tools` array in `src/lib/tools.ts`.

The sidebar nav link and `/tools/<tool>` route appear automatically.

## Deployment (GitHub Pages, custom domain)

Pull requests and pushes to `main` run `.github/workflows/ci.yml`
(`mise run ci`). All workflows set up Node and pnpm with mise through
`.github/actions/setup`.

Pushing to `main` triggers `.github/workflows/deploy.yml`, which builds the site
and deploys it to GitHub Pages.

One-time repo setup:

1. **Settings → Pages → Build and deployment → Source**: select
   **GitHub Actions**.
2. Put your domain in **`public/CNAME`** (currently a placeholder `example.com`)
   and set the same domain under **Settings → Pages → Custom domain**.
3. Point your domain's DNS at GitHub Pages.

The workflow copies `index.html` to `404.html` so client-side routes resolve on
hard refresh / deep links.

## Contributing / AI agents

See [`AGENTS.md`](./AGENTS.md) for coding standards. `CLAUDE.md` symlinks to it.
