#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node spec/ensure-build.mjs
exec node --test --test-reporter=spec spec/spec.test.mjs
