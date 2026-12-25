FROM nginx:alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY index.html styles.css app.js sw.js manifest.webmanifest /usr/share/nginx/html/
COPY icon-192.png icon-512.png icon-maskable-512.png /usr/share/nginx/html/
EXPOSE 80
