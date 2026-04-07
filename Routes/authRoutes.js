const express = require('express');
const router = express.Router();
const auth = require("../Controllers/AuthController");
const { loginLimiter } = require('../middleware/rateLimiter');

router.post('/register', auth.register);
router.get('/verify/:token', auth.verifyEmail);
router.post('/login', loginLimiter, auth.login);

module.exports = router;