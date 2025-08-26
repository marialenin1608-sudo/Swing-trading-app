FROM node:18-alpine

WORKDIR /app

# Copiar package.json y package-lock.json
COPY package*.json ./

# Instalar dependencias
RUN npm install --omit=dev

# Copiar el resto de la aplicación
COPY . .

EXPOSE 3001

CMD ["npm", "start"]