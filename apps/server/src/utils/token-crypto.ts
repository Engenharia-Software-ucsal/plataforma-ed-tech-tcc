import crypto from "node:crypto";
import { env } from "@busuucsal-v3/env/server";

const PREFIX = "enc:v1:";
const IV_BYTES = 12;

/**
 * Deriva uma chave AES-256 de 32 bytes. Recomenda-se definir `TOKEN_ENCRYPTION_KEY`
 * dedicada em produção; na ausência dela, deriva a partir de `GOOGLE_CLIENT_SECRET`.
 * Trocar a chave torna ilegíveis os tokens já gravados (ver `readRefreshToken`).
 */
function deriveKey(secret = env.TOKEN_ENCRYPTION_KEY ?? env.GOOGLE_CLIENT_SECRET): Buffer {
	return crypto.createHash("sha256").update(secret).digest();
}

export function hashSessionId(sessionId: string): string {
	return crypto.createHash("sha256").update(sessionId).digest("hex");
}

export function encryptToken(plaintext: string, secret?: string): string {
	const iv = crypto.randomBytes(IV_BYTES);
	const cipher = crypto.createCipheriv("aes-256-gcm", deriveKey(secret), iv);
	const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
	const tag = cipher.getAuthTag();
	return `${PREFIX}${iv.toString("base64url")}:${tag.toString("base64url")}:${encrypted.toString("base64url")}`;
}

/**
 * Descriptografa tokens no formato `enc:v1:<iv>:<tag>:<ciphertext>`.
 * Valores legados sem prefixo são devolvidos como estão até serem regravados no próximo login.
 */
export function decryptToken(stored: string, secret?: string): string {
	if (!stored.startsWith(PREFIX)) {
		return stored;
	}
	const parts = stored.slice(PREFIX.length).split(":");
	if (parts.length !== 3) {
		throw new Error("Formato de token criptografado inválido.");
	}
	const [ivB64, tagB64, dataB64] = parts as [string, string, string];
	const decipher = crypto.createDecipheriv(
		"aes-256-gcm",
		deriveKey(secret),
		Buffer.from(ivB64, "base64url"),
	);
	decipher.setAuthTag(Buffer.from(tagB64, "base64url"));
	const decrypted = Buffer.concat([
		decipher.update(Buffer.from(dataB64, "base64url")),
		decipher.final(),
	]);
	return decrypted.toString("utf8");
}
