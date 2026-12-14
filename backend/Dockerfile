FROM debian:bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates cron git openssh-client python3 python3-requests python3-pil \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /opt/ffxl
COPY scripts/ /opt/ffxl/
COPY crontab /etc/cron.d/ffxl-ig
RUN chmod 644 /etc/cron.d/ffxl-ig
ENTRYPOINT ["python3", "/opt/ffxl/entrypoint.py"]
CMD ["cron"]
