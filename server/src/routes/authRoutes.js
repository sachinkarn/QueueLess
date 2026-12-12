const express = require("express");

const {
  register,
  registerBusinessOwner,
  login,
  getMe
} = require("../controllers/authController");

const { protect } = require("../middleware/authMiddleware");

const router = express.Router();

router.post("/register", register);
router.post("/register-business-owner", registerBusinessOwner);
router.post("/login", login);
router.get("/me", protect, getMe);

module.exports = router;
