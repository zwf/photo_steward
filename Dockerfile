FROM python:3.11-slim

WORKDIR /app
COPY app.py auth.py ./
COPY static/index.html static/styles.css static/app.js static/login.html static/login.js ./static/

ENV PHOTO_STEWARD_STATE_DIR=/tmp/photo-steward
USER 10001:10001
EXPOSE 8000
CMD ["sh", "-c", "exec python app.py --host 0.0.0.0 --port \"${PORT:-8000}\""]
