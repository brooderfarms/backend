const express = require('express');
const router = express.Router();
const db = require('../db');
const { requireAuth } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { createCampaignSchema } = require('../validation/schemas');

// create campaign
router.post('/', requireAuth, validate(createCampaignSchema), async (req, res) => {
  const payload = req.validated;
  payload.creator_id = req.user.id;
  // ... insert using payload ...
});

module.exports = router;