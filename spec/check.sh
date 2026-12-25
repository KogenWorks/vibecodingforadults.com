#!/bin/sh
set -eu
node spec/ensure-build.mjs
exec node --test spec/spec.test.mjs
