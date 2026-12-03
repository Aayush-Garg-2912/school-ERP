const express = require("express");
const {
  getWhatsAppStats,
  getWhatsAppMessages,
  sendMessage,
  getBirthdays,
  dispatchBirthdays,
  dispatchFeeReminders,
} = require("../controllers/whatsapp.controller");

const { protect } = require("../middleware/auth.middleware");
const { allowPermissions } = require("../middleware/permissionMiddleware");
const { requireFeature } = require("../middleware/featureMiddleware");

const router = express.Router();

router.get("/stats", protect, requireFeature("whatsapp"), allowPermissions("whatsapp:view"), getWhatsAppStats);
router.get("/messages", protect, requireFeature("whatsapp"), allowPermissions("whatsapp:view"), getWhatsAppMessages);
router.post("/send", protect, requireFeature("whatsapp", "customBroadcast"), allowPermissions("whatsapp:send"), sendMessage);
router.get("/birthdays", protect, requireFeature("whatsapp", "birthdayEngine"), allowPermissions("whatsapp:view"), getBirthdays);
router.post("/birthdays/dispatch", protect, requireFeature("whatsapp", "birthdayEngine"), allowPermissions("whatsapp:send"), dispatchBirthdays);
router.post("/fee-reminders", protect, requireFeature("whatsapp", "dueReminders"), allowPermissions("whatsapp:send"), dispatchFeeReminders);

module.exports = router;
