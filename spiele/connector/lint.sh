#!/usr/bin/env sh
# Golangci-Lint für den Connector.
#
# Standardmäßig werden nur Befunde in Änderungen seit HEAD gemeldet, damit der
# vorhandene Altbestand den Einstieg nicht blockiert. Für einen vollen Lauf:
#
#     LINT_BASE= ./lint.sh
#
# In CI kann LINT_BASE auf den Zielbranch zeigen, z. B. origin/main.
set -eu
cd "$(dirname "$0")"

if [ -n "${LINT_BASE-HEAD}" ]; then
    set -- --new-from-rev="${LINT_BASE-HEAD}"
else
    set --
fi

if command -v golangci-lint >/dev/null 2>&1; then
    exec golangci-lint run "$@" ./...
fi
exec go run github.com/golangci/golangci-lint/v2/cmd/golangci-lint@v2.15.0 run "$@" ./...
