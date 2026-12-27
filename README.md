<h1><img src="web/favicon.svg" alt="" width="50" height="50" align="top" style="vertical-align: middle;" /> Pyramidiarchive</h1>

Archives the daily YLE Sanapyramidi game to `data/<year>/<month>/<day>/daily.json`.

## Deployment

On server:

```bash
echo 'CLOUDFLARE_API_TOKEN=...' > .env
./scripts/pod.sh  # optionally set COMPOSE=podman-compose
```

From local:

```bash
./scripts/upload.sh user@host:/path/to/remote/pyramidiarchive/
```

CF deployments need an API token with `Read & Edit` for `DNS & Zones: Zone` for the deployment domain zone (at `My profile` -> `API credentials`).

For rootless podman to be able to bind to <1024 ports, add the following line to `/etc/sysctl.d/99-unprivileged-ports.conf`:

```
net.ipv4.ip_unprivileged_port_start=0
```

