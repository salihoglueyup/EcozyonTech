// Creates a key for two-step admin sign-in. Runs locally and sends nothing
// anywhere: put the key in ADMIN_TOTP_SECRET and add it to an authenticator app.
import { randomBytes } from 'node:crypto';

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

// 32 base32 characters = 160 random bits (256 is a multiple of 32, so no bias).
const secret = [...randomBytes(32)].map((byte) => ALPHABET[byte % 32]).join('');

console.log(`ADMIN_TOTP_SECRET=${secret}

Authenticator app: add an account with "enter a setup key" and type the key above
(time based, 6 digits), or use this URI:
otpauth://totp/Ecozyon%20Tech:admin?secret=${secret}&issuer=Ecozyon%20Tech

Treat the key like a password. Do not commit it or paste it into a chat.`);
