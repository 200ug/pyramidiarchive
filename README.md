# Pyramidiarchive

Archives the daily YLE Sanapyramidi game to `data/<year>/<month>/<day>/daily.json`.

---

Rootless podman requires this to `/etc/sysctl.d/99-unprivileged-ports.conf` for binding port to <1024:

```
net.ipv4.ip_unprivileged_port_start=0
```
