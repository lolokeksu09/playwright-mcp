FROM node:22-slim
WORKDIR /app
COPY gateway.cjs .
USER node
CMD ["node", "gateway.cjs"]
