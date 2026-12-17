// check-vapid.mjs
import * as webpush from "web-push";

const vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
const vapidPrivateKey = process.env.VAPID_PRIVATE_KEY;
const vapidSubject = process.env.VAPID_SUBJECT || "mailto:test@test.com";

console.log("Validando claves VAPID...");
console.log("Public key length:", vapidPublicKey?.length);
console.log("Private key length:", vapidPrivateKey?.length);

try {
  webpush.setVapidDetails(vapidSubject, vapidPublicKey, vapidPrivateKey);
  console.log("✅ Claves VAPID válidas");
} catch (error) {
  console.error("❌ Error:", error.message);
  console.log("\nGenerando nuevas claves...");
  const newKeys = webpush.generateVAPIDKeys();
  console.log("\nCopiá estas líneas en tu .env:");
  console.log(`NEXT_PUBLIC_VAPID_PUBLIC_KEY=${newKeys.publicKey}`);
  console.log(`VAPID_PRIVATE_KEY=${newKeys.privateKey}`);
}
