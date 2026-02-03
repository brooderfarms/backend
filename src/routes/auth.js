const express = require('express');
const router = express.Router();
const db = require('../db');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const validate = require('../middleware/validate');
const { registerSchema, loginSchema } = require('../validation/schemas');

// register
router.post('/register', validate(registerSchema), async (req, res) => {
  const { name, email, password, account_type } = req.validated;
  // ... rest unchanged
});

// login
router.post('/login', validate(loginSchema), async (req, res) => {
  const { email, password } = req.validated;
  // ... rest unchanged
});

module.exports = router;