import { describe, expect, it, vi } from "vitest";
import { authenticateWithGoogle } from "../src/services/auth.service.js";
import {
	decryptToken,
	encryptToken,
	hashSessionId,
} from "../src/utils/token-crypto.js";

// @ts-expect-error
globalThis.__mockGetPayload = vi.fn();

vi.mock("google-auth-library", () => {
	return {
		OAuth2Client: vi.fn().mockImplementation(() => {
			return {
				getToken: vi.fn().mockResolvedValue({
					tokens: { id_token: "mock_id_token", refresh_token: "mock_refresh" },
				}),
				verifyIdToken: vi.fn().mockResolvedValue({
					getPayload: () => globalThis.__mockGetPayload(),
				}),
			};
		}),
	};
});

// Mock database to prevent actual inserts during logic test
vi.mock("../src/db/index.js", () => {
	return {
		db: {
			query: {
				users: {
					findFirst: vi.fn().mockResolvedValue(null),
				},
			},
			insert: vi.fn().mockReturnValue({
				values: vi.fn().mockReturnValue({
					returning: vi.fn().mockResolvedValue([
						{
							id: "mock_user_id",
							name: "Student",
							email: "student@ucsal.edu.br",
							googleRefreshToken: "mock_refresh",
						},
					]),
				}),
			}),
		},
	};
});

describe("authenticateWithGoogle domain restrictions", () => {
	it("should throw UNAUTHORIZED_DOMAIN if email does not end with @ucsal.edu.br", async () => {
		// @ts-expect-error
		globalThis.__mockGetPayload.mockReturnValue({
			email: "student@gmail.com",
			email_verified: true,
			hd: "gmail.com",
			sub: "12345",
			name: "Student",
			picture: "pic.jpg",
		});

		await expect(authenticateWithGoogle("auth_code")).rejects.toThrow(
			"UNAUTHORIZED_DOMAIN",
		);
	});

	it("should throw UNAUTHORIZED_DOMAIN if email_verified is not true", async () => {
		// @ts-expect-error
		globalThis.__mockGetPayload.mockReturnValue({
			email: "student@ucsal.edu.br",
			email_verified: false,
			hd: "ucsal.edu.br",
			sub: "12345",
			name: "Student",
			picture: "pic.jpg",
		});

		await expect(authenticateWithGoogle("auth_code")).rejects.toThrow(
			"UNAUTHORIZED_DOMAIN",
		);
	});

	it("should throw UNAUTHORIZED_DOMAIN if hd claim does not match ucsal.edu.br", async () => {
		// @ts-expect-error
		globalThis.__mockGetPayload.mockReturnValue({
			email: "student@ucsal.edu.br",
			email_verified: true,
			sub: "12345",
			name: "Student",
			picture: "pic.jpg",
		});

		await expect(authenticateWithGoogle("auth_code")).rejects.toThrow(
			"UNAUTHORIZED_DOMAIN",
		);
	});

	it("should proceed for verified @ucsal.edu.br Workspace user and omit googleRefreshToken", async () => {
		// @ts-expect-error
		globalThis.__mockGetPayload.mockReturnValue({
			email: "student@ucsal.edu.br",
			email_verified: true,
			hd: "ucsal.edu.br",
			sub: "12345",
			name: "Student",
			picture: "pic.jpg",
		});

		const result = await authenticateWithGoogle("auth_code");
		expect(result).toHaveProperty("sessionId");
		expect(result.user).toBeDefined();
		expect(result.user).not.toHaveProperty("googleRefreshToken");
	});
});

describe("token-crypto", () => {
	it("encrypts and decrypts refresh tokens with AES-256-GCM and preserves legacy plaintext", () => {
		const raw = "1//0g_dummy_refresh_token_value";
		const encrypted = encryptToken(raw, "test-secret-key");
		expect(encrypted.startsWith("enc:v1:")).toBe(true);
		expect(encrypted).not.toContain(raw);
		expect(decryptToken(encrypted, "test-secret-key")).toBe(raw);
		expect(decryptToken("legacy-plaintext-token", "test-secret-key")).toBe(
			"legacy-plaintext-token",
		);
	});

	it("hashes session IDs deterministically with SHA-256", () => {
		const rawSession = "a".repeat(64);
		const hashed = hashSessionId(rawSession);
		expect(hashed).toHaveLength(64);
		expect(hashed).not.toBe(rawSession);
		expect(hashSessionId(rawSession)).toBe(hashed);
	});
});
