# Minimal cron image — just hits the notify endpoint once and exits.
FROM alpine:3.19
RUN apk add --no-cache curl
CMD sh -c 'curl -sS -X POST "https://$BACKEND_URL/api/push/check-and-notify" -H "X-Cron-Secret: $CRON_SECRET"; echo done'
