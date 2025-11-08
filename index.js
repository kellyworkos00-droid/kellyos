const express = require('express');
const path = require('path');
const fs = require('fs');
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 4000;

// Configure CORS to allow the frontend origin(s).
// Set ALLOWED_ORIGINS in server .env as a comma-separated list, e.g.:
// ALLOWED_ORIGINS=http://localhost:3000,https://kellos.co.ke
const rawOrigins = process.env.ALLOWED_ORIGINS || 'http://localhost:3000,https://kellos.co.ke';
const allowedOrigins = rawOrigins.split(',').map((s) => s.trim()).filter(Boolean);
console.log('Allowed CORS origins:', allowedOrigins);

app.use(
  cors({
    origin: function (origin, callback) {
      // allow requests with no origin (e.g., mobile apps, curl)
      if (!origin) return callback(null, true);
      if (allowedOrigins.indexOf(origin) !== -1) {
        return callback(null, true);
      }
      const msg = `The CORS policy for this site does not allow access from the specified Origin: ${origin}`;
      return callback(new Error(msg), false);
    },
  })
);
app.use(express.json());

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', uptime: process.uptime() });
});

// Simple signup endpoint - appends to server/signups.json
app.post('/api/signup', async (req, res) => {
  const { name, email } = req.body || {};
  if (!name || typeof name !== 'string' || name.trim().length < 2) {
    return res.status(400).json({ error: 'Name is required and must be at least 2 characters.' });
  }
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!email || typeof email !== 'string' || !emailRegex.test(email)) {
    return res.status(400).json({ error: 'A valid email is required.' });
  }

  try {
    const created = await prisma.signup.create({
      data: {
        name: name.trim(),
        email: email.trim().toLowerCase(),
      },
    });
    return res.status(201).json({ ok: true, signup: created });
  } catch (err) {
    console.error('Failed to store signup', err);
    // handle unique constraint violation (email already exists)
    if (err && err.code === 'P2002') {
      return res.status(409).json({ error: 'Email already signed up.' });
    }
    return res.status(500).json({ error: 'Failed to store signup' });
  }
});

// Optional: endpoint to list signups (for admin/dev)
app.get('/api/signups', async (req, res) => {
  try {
    const list = await prisma.signup.findMany({ orderBy: { createdAt: 'desc' } });
    res.json({ ok: true, signups: list });
  } catch (err) {
    console.error('Failed to fetch signups', err);
    res.status(500).json({ error: 'Failed to fetch signups' });
  }
});

app.listen(PORT, () => {
  console.log(`Kelly Work OS backend listening on http://localhost:${PORT}`);
});
