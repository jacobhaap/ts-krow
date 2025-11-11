// deno-fmt-ignore
import { asyncLoop, utf8ToBytes, type KDFInput,
	kdfInputToBytes } from "npm:@noble/hashes@2.0.1/utils.js";
import { blake3 } from "npm:@noble/hashes@2.0.1/blake3.js";
import { blockSize, setUint32 } from "./utils.ts";
// deno-fmt-ignore
import { accInit, fill, lookup, traverseInit,
	traverseOutput, xorAcc } from "./traverse.ts";

/** KrowOpts are krow key derivation options. */
export type KrowOpts = {
	/** m is the memory size in KiB. */
	m: number;
	/** t is the time factor. */
	t: number;
	/** s is the security mode as a percentage of data-dependent lookups. */
	s: number;
	/** dkLen is the derived key length in bytes (default = 32). */
	dkLen?: number;
	/**
	 * asyncTick is the most time in ms where the asynchronous function
	 * can block execution (default = 10).
	 */
	asyncTick?: number;
	/** random is the fill phase random dependency mode (default = true). */
	random?: boolean;
	/** mutable is the lookup phase mutability (default = true). */
	mutable?: boolean;
	/** onProgress is a progress callback. */
	onProgress?: (completed: number, total: number) => void;
};

const KROW = "KROW";

function krowInit(
	password: KDFInput,
	salt: KDFInput,
	context: string | null,
	opts: KrowOpts
) {
	// Extract options with defaults
	const { m, t, s, dkLen = 32, mutable = true, random = true } = opts;
	// Validate received memory factor
	if ((m * 1024) < (4096)) {
		throw new RangeError("memory factor must be >= 4096 (4 KiB)");
	}
	if ((m & (m - 1)) !== 0) {
		throw new SyntaxError("memory factor must be a power of 2");
	}
	const size = blockSize(m);
	if ((size & 127) !== 0) {
		throw new SyntaxError("block size must be a multiple of 128");
	}
	const blocks = (m * 1024) / size;
	const words = size >>> 2;
	// Validate received time factor
	if (t < 1) {
		throw new RangeError("time factor must be >= 1");
	}
	// Validate received security mode
	if (s < 0 || s > 100) {
		throw new RangeError("security mode must be between 0 and 100");
	}
	// Ensure bytes from password, salt, and context
	password = kdfInputToBytes(password);
	salt = kdfInputToBytes(salt);
	if (context === null) { context = ""; }
	// Prefix KROW to the context
	context = KROW + context;
	const context_bytes = utf8ToBytes(context);
	// Encode and bind parameters as prefix
	const prefix = new Uint8Array(16);
	setUint32(0, m, prefix), setUint32(4, t, prefix);
	setUint32(8, s, prefix), setUint32(12, dkLen, prefix);
	// Concatenate prefix, password, and salt
	// Initialize BLAKE3 hasher
	const h = blake3.create({ context: context_bytes, dkLen: size * 2 });
	// Absorb prefix, password, and salt
	h.update(prefix), h.update(password), h.update(salt);
	// Create commitment from BLAKE3 digest
	const commit = h.digest();
	h.destroy();
	// Zero out password, salt, and context
	password.fill(0), salt.fill(0), context_bytes.fill(0);
	// Allocate memory buffer
	const mem = new Uint32Array((size * blocks) >>> 2);
	// Fill memory with zeros
	mem.fill(0);
	// Seed blocks 0 and 1 with commitment
	const len = Math.min(commit.length >>> 2, 2 * words);
	const seed = new Uint32Array(commit.buffer, commit.byteOffset, len);
	mem.set(seed, 0);
	// Allocate tmp block for mixing
	const tmp = new Uint32Array(words);
	// Return initialized state
	return { commit, dkLen, mutable, random, size, blocks, words, mem, tmp };
}

function krowOutput(
	mem: Uint32Array,
	acc: Uint8Array,
	commit: Uint8Array,
	dkLen: number,
	tmp: Uint32Array
): Uint8Array {
	// Bind KROW and domain byte as context
	const context = utf8ToBytes(KROW);
	// Initialize BLAKE3 hasher
	const h = blake3.create({ context, dkLen });
	// Absorb accumulator and commitment
	h.update(acc), h.update(commit);
	// Get BLAKE3 digest
	const out = h.digest();
	h.destroy();
	// Zero out sensitive data
	mem.fill(0);
	acc.fill(0);
	commit.fill(0);
	tmp.fill(0);
	// Return output from BLAKE3 digest
	return out;
}

/**
 * The krow key derivation function, synchronous version.
 * @example
 * const PASSWORD = "Unmake the Wild Light";
 * const SALT = "65daysofstatic";
 * const opts: KrowOpts = { m: 16 * 1024, t: 2, s: 25 };
 * const dk = krow(PASSWORD, SALT, null, opts);
 */
export function krow(
	password: KDFInput,
	salt: KDFInput,
	context: string | null,
	opts: KrowOpts
): Uint8Array {
	// Initialize from password, salt, context, and opts
	const { commit, mem, size, blocks, words, dkLen, random, mutable, tmp } =
		krowInit(password, salt, context, opts);
	// Extract factors from options
	const { t, s, onProgress } = opts;
	// Get initial transversal state
	const { total, accumulators, nDI, nDD } = traverseInit(blocks, t, s);
	let completed = 0;
	// Complete t memory traversals
	for (let ctr = 0; ctr < t; ctr++) {
		// If not first traversal, apply previous accumulator XOR
		if (ctr > 0) {
			xorAcc(accumulators[ctr - 1], mem, blocks, words, size, ctr);
		}
		// Fill phase - Complete one pass over the memory
		for (let i = 0; i < blocks; i++) {
			fill(mem, blocks, words, size, i, ctr, random, tmp);
			if (onProgress) { completed++, onProgress(completed, total); }
		}
		// Lookup phase - Complete one unit t worth of lookups
		const acc = accInit(mem, blocks, words);
		const off = ctr * blocks;
		// Repeat data-independent lookups
		for (let i = 0; i < nDI; i++) {
			lookup(mem, blocks, words, size, "DI", acc, tmp, mutable, off + i);
			if (onProgress) { completed++, onProgress(completed, total); }
		}
		// Repeat data-dependent lookups
		for (let i = 0; i < nDD; i++) {
			lookup(mem, blocks, words, size, "DD", acc, tmp, mutable);
			if (onProgress) { completed++, onProgress(completed, total); }
		}
		// Store this traversal's accumulator
		accumulators.push(acc);
	}
	// Generate block-sized finalization of all accumulators
	const accFinal = traverseOutput(accumulators, size);
	// Finalize from accumulator and commitment, return derived key
	return krowOutput(mem, accFinal, commit, dkLen, tmp);
}

/**
 * The krow key derivation function, asynchronous version.
 * @example
 * const PASSWORD = "Unmake the Wild Light";
 * const SALT = "65daysofstatic";
 * const opts: KrowOpts = { m: 16 * 1024, t: 2, s: 25 };
 * const dk = await krowAsync(PASSWORD, SALT, null, opts);
 */
export async function krowAsync(
	password: KDFInput,
	salt: KDFInput,
	context: string | null,
	opts: KrowOpts
): Promise<Uint8Array> {
	// Initialize from password, salt, context, and opts
	const { commit, mem, size, blocks, words, dkLen, random, mutable, tmp } =
		krowInit(password, salt, context, opts);
	// Check if asyncTick is defined, default to 10 when not
	const asyncTick = opts.asyncTick ?? 10;
	// Extract factors from options
	const { t, s, onProgress } = opts;
	// Get initial transversal state
	const { total, accumulators, nDI, nDD } = traverseInit(blocks, t, s);
	let completed = 0;
	// Complete t memory traversals
	for (let ctr = 0; ctr < t; ctr++) {
		// If not first traversal, apply previous accumulator XOR
		if (ctr > 0) {
			xorAcc(accumulators[ctr - 1], mem, blocks, words, size, ctr);
		}
		// Fill phase - Complete one pass over the memory
		await asyncLoop(blocks, asyncTick, (i) => {
			fill(mem, blocks, words, size, i, ctr, random, tmp);
			if (onProgress) { completed++, onProgress(completed, total); }
		});
		// Lookup phase - Complete one unit t worth of lookups
		const acc = accInit(mem, blocks, words);
		const off = ctr * blocks;
		// Repeat data-independent lookups
		await asyncLoop(nDI, asyncTick, (i) => {
			lookup(mem, blocks, words, size, "DI", acc, tmp, mutable, off + i);
			if (onProgress) { completed++, onProgress(completed, total); }
		});
		// Repeat data-dependent lookups
		await asyncLoop(nDD, asyncTick, () => {
			lookup(mem, blocks, words, size, "DD", acc, tmp, mutable);
			if (onProgress) { completed++, onProgress(completed, total); }
		});
		// Store this traversal's accumulator
		accumulators.push(acc);
	}
	// Generate block-sized finalization of all accumulators
	const accFinal = traverseOutput(accumulators, size);
	// Finalize from accumulator and commitment, return derived key
	return krowOutput(mem, accFinal, commit, dkLen, tmp);
}
