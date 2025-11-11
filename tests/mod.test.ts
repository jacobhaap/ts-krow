import {
	assertEquals,
	assertNotEquals,
	assertThrows
} from "jsr:@std/assert@1.0.15";
import { bytesToHex } from "npm:@noble/hashes@2.0.1/utils.js";
import { krow, krowAsync } from "../src/mod.ts";
import { vectors } from "./vectors.ts";

const PASSWORD = "password";
const SALT = "salt";

const encoder = new TextEncoder();

Deno.test("key derivation with krow", async (t) => {
	for (const v of vectors) {
		await t.step(v.factor, () => {
			const dk = krow(PASSWORD, SALT, null, v.opts);
			assertEquals(
				bytesToHex(dk),
				v.dk,
				`invalid derived key for ${v.factor}`
			);
		});
	}
});

Deno.test("key derivation with krowAsync", async (t) => {
	for (const v of vectors) {
		await t.step(v.factor, async () => {
			const dk = await krowAsync(PASSWORD, SALT, null, v.opts);
			assertEquals(
				bytesToHex(dk),
				v.dk,
				`invalid derived key for ${v.factor}`
			);
		});
	}
});

Deno.test("krow factor validation", async (t) => {
	// Reject memory size below 4 KiB
	await t.step("reject memory size below 4 KiB", () => {
		assertThrows(() => krow(PASSWORD, SALT, null, { m: 3, t: 1, s: 0 }));
	});
	// Reject non-power of 2 memory size
	await t.step("reject non-power of 2 memory size", () => {
		assertThrows(() =>
			krow(PASSWORD, SALT, null, { m: 10000, t: 1, s: 0 })
		);
	});
	// Reject time factor below 1
	await t.step("reject time factor below 1", () => {
		assertThrows(() =>
			krow(PASSWORD, SALT, null, { m: 16 * 1024, t: 0, s: 0 })
		);
	});
	// Reject negative time factor
	await t.step("reject negative time factor", () => {
		assertThrows(() =>
			krow(PASSWORD, SALT, null, { m: 16 * 1024, t: -1, s: 0 })
		);
	});
	// Reject negative security mode
	await t.step("reject negative security mode", () => {
		assertThrows(() =>
			krow(PASSWORD, SALT, null, { m: 16 * 1024, t: 1, s: -1 })
		);
	});
	// Reject security mode above 100
	await t.step("reject security mode above 100", () => {
		assertThrows(() =>
			krow(PASSWORD, SALT, null, { m: 16 * 1024, t: 1, s: 101 })
		);
	});
});

Deno.test("krow input variation", async (t) => {
	// Different passwords produce different derived keys
	await t.step("different passwords produce different derived keys", () => {
		const dk1 = krow("password1", SALT, null, {
			m: 16 * 1024,
			t: 1,
			s: 0
		});
		const dk2 = krow("password2", SALT, null, {
			m: 16 * 1024,
			t: 1,
			s: 0
		});
		assertNotEquals(dk1, dk2);
	});
	// Different salts produce different derived keys
	await t.step("different salts produce different derived keys", () => {
		const dk1 = krow(PASSWORD, "salt1", null, {
			m: 16 * 1024,
			t: 1,
			s: 0
		});
		const dk2 = krow(PASSWORD, "salt2", null, {
			m: 16 * 1024,
			t: 1,
			s: 0
		});
		assertNotEquals(dk1, dk2);
	});
	// Presence of context impacts derived key
	await t.step("presence of context impacts derived key", () => {
		const dk1 = krow(PASSWORD, SALT, "context", {
			m: 16 * 1024,
			t: 1,
			s: 0
		});
		const dk2 = krow(PASSWORD, SALT, null, {
			m: 16 * 1024,
			t: 1,
			s: 0
		});
		assertNotEquals(dk1, dk2);
	});
	// Different contexts produce different derived keys
	await t.step("different contexts produce different derived keys", () => {
		const dk1 = krow(PASSWORD, SALT, "context1", {
			m: 16 * 1024,
			t: 1,
			s: 0
		});
		const dk2 = krow(PASSWORD, SALT, "context2", {
			m: 16 * 1024,
			t: 1,
			s: 0
		});
		assertNotEquals(dk1, dk2);
	});
	// String and Uint8Array passwords are equivalent
	await t.step("string and Uint8Array passwords are equivalent", () => {
		const dk1 = krow(PASSWORD, SALT, null, {
			m: 16 * 1024,
			t: 1,
			s: 0
		});
		const dk2 = krow(encoder.encode(PASSWORD), SALT, null, {
			m: 16 * 1024,
			t: 1,
			s: 0
		});
		assertEquals(dk1, dk2);
	});
	// String and Uint8Array salts are equivalent
	await t.step("string and Uint8Array salts are equivalent", () => {
		const dk1 = krow(PASSWORD, SALT, null, {
			m: 16 * 1024,
			t: 1,
			s: 0
		});
		const dk2 = krow(PASSWORD, encoder.encode(SALT), null, {
			m: 16 * 1024,
			t: 1,
			s: 0
		});
		assertEquals(dk1, dk2);
	});
});
