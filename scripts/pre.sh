#!/usr/bin/env bash

# manually runnable pre-commit script

golangci-lint fmt
golangci-lint run --disable errcheck
go test -v ./...

