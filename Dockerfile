FROM node:22-alpine
WORKDIR /app
COPY --chown=node:node public/ public/
COPY --chown=node:node server/ server/
COPY --chown=node:node src/catalog.json src/catalog.json
RUN mkdir /rooms && chown node:node /rooms
USER node
ENV HOST=0.0.0.0 PORT=8080 GRIDLINE_ROOM_DIR=/rooms
VOLUME ["/rooms"]
EXPOSE 8080
CMD ["node","server/local.mjs"]
