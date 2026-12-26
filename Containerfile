FROM docker.io/library/golang:1.26 AS build
WORKDIR /src
COPY go.mod main.go ./
RUN CGO_ENABLED=0 go build -o /app/archiver .

FROM docker.io/library/alpine:3.22
WORKDIR /app
ENV TZ=Europe/Helsinki
ENV PYRAMIDIARCHIVE_SEED=0
RUN apk add --no-cache bash ca-certificates tzdata
COPY --from=build /app/archiver /app/archiver
COPY scripts/cron.sh scripts/start.sh /app/scripts/
RUN chmod +x /app/scripts/*.sh && /app/scripts/cron.sh
ENTRYPOINT ["/app/scripts/start.sh"]
