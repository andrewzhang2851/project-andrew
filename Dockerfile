FROM node:22-alpine
WORKDIR /app
COPY package.json server.js netease.js index.html style.css library.js app.js ./
ENV PORT=3000
ENV APP_MODE=hosted
EXPOSE 3000
CMD ["node", "server.js"]
