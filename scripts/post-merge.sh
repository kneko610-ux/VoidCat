#!/bin/bash
set -e

export PATH="./node_modules/.bin:$PATH"

if command -v npm &> /dev/null; then
  npm install
elif command -v node &> /dev/null; then
  node -e "const{execSync}=require('child_process');execSync('npx --yes npm install',{stdio:'inherit'})"
fi

drizzle-kit push
