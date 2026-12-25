#!/bin/sh
# Realtime listens on IPv6 only, which also covers IPv4, and cannot start on a
# server where IPv6 is switched off. Use IPv4 there.
if [ ! -s /proc/net/if_inet6 ]; then
    sed -i 's/socket_opts: \[:inet6\]/socket_opts: [:inet]/' /app/releases/*/runtime.exs
fi
exec /app/run.sh "$@"
