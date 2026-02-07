#!/bin/sh

# Start Nginx
nginx

# Start Next.js application
HOSTNAME="0.0.0.0" node server.js
