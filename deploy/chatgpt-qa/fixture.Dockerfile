FROM node:22-slim
WORKDIR /app
COPY fixture.cjs .
USER node
CMD ["node", "fixture.cjs"]
