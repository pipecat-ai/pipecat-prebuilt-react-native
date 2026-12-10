#!/bin/bash
# Starts the native projects over: removes them, Expo's cache and node_modules,
# installs the dependencies again, and generates the native projects. Run it
# after changing native dependencies or app.json, or when a build fails in the
# generated projects.
set -e
cd "$(dirname "$0")/.."

rm -rf .expo ios android node_modules
npm install
npx expo prebuild
