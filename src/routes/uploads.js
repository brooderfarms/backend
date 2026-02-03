const express = require('express');
const router = express.Router();
const { S3Client, PutObjectCommand } = require('@aws-sdk/client-s3');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');
const { requireAuth } = require('../middleware/auth');
const db = require('../db');
const crypto = require('crypto');

const REGION = process.env.AWS_REGION;
const BUCKET = process.env.S3_BUCKET;
const ACCESS_KEY = process.env.AWS_ACCESS_KEY_ID;
const SECRET_KEY = process.env.AWS_SECRET_ACCESS_KEY;

const s3 = new S3Client({
  region: REGION,
  credentials: { accessKeyId: ACCESS_KEY, secretAccessKey: SECRET_KEY }
});

router.post('/sign', requireAuth, async (req, res) => {
  const { filename, contentType = 'application/octet-stream', campaignId, type = 'gallery' } = req.body;
  if (!filename || !campaignId) return res.status(400).json({ error: 'Missing filename or campaignId' });

  const key = `${req.user.id}/${Date.now()}-${crypto.randomBytes(6).toString('hex')}-${filename}`;
  const command = new PutObjectCommand({ Bucket: BUCKET, Key: key, ContentType: contentType, ACL: 'public-read' });
  try {
    const signedUrl = await getSignedUrl(s3, command, { expiresIn: 60 });
    const fileUrl = `https://${BUCKET}.s3.${REGION}.amazonaws.com/${key}`;
    res.json({ signedUrl, fileUrl, key });
  } catch (err) {
    console.error('Error creating signed url', err);
    res.status(500).json({ error: 'Could not create signed url' });
  }
});

router.post('/', requireAuth, async (req, res) => {
  const { campaignId, url, type = 'gallery' } = req.body;
  if (!campaignId || !url) return res.status(400).json({ error: 'Missing campaignId or url' });
  try {
    const [img] = await db('images').insert({ campaign_id: campaignId, url, type }).returning('*');
    res.status(201).json({ data: img });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;