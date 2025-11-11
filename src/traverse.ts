import { blake3 } from "npm:@noble/hashes@2.0.1/blake3.js";
import { setUint32, xorWords } from "./utils.ts";
import { blockMix } from "./mix.ts";

const F_MAGIC = 0x9E3779B1 >>> 0, L_MAGIC = 0x9E3779B9 >>> 0;
const D_1 = 0x02, D_2 = 0x08, D_3 = 0x10, D_4 = 0x20, D_5 = 0x40;

export function fill(
	mem: Uint32Array,
	blocks: number,
	words: number,
	size: number,
	index: number,
	pass: number,
	random: boolean,
	tmp: Uint32Array
): void {
	// Set offset
	const off = index * words;
	// Sequential dependency (previous block)
	if (index > 0) { xorWords(mem, off - words, mem, off, words); }
	// Random dependency (optional)
	if (random === true) {
		// Derive v for selecting a random dependency. Combines the pass
		// and index to produce a value for modulo-based memory indexing.
		const v = ((pass * F_MAGIC) ^ index) >>> 0;
		// Dependency index calculation
		let dep = (pass === 0 && index > 0) ? (v % index) : (v % blocks);
		// Force different index to avoid self-XOR
		if (dep === index) { dep = (index + 1 + (v >>> 1)) % blocks; }
		xorWords(mem, dep * words, mem, off, words);
	}
	// Mixing - Write into tmp, then copy back into mem
	blockMix(mem, off, tmp, size);
	mem.set(tmp, off);
}

function deriveIndices(
	domain: number,
	v1: number,
	v2: number,
	v3: number,
	blocks: number
): [number, number, number] {
	// Encode values
	const buf = new Uint8Array(12);
	setUint32(0, v1, buf);
	setUint32(4, v2, buf);
	setUint32(8, v3, buf);
	// Initialize BLAKE3 hasher
	const h = blake3.create({ dkLen: 12 });
	// Absorb domain byte
	h.update(Uint8Array.from([domain]));
	// Absorb encoded values, get digest
	h.update(buf), buf.fill(0);
	const d = h.digest();
	h.destroy();
	// Extract indices from digest
	const indices = new Uint32Array(d.buffer, 0, 3);
	return [indices[0] % blocks, indices[1] % blocks, indices[2] % blocks];
}

function diIndices(index: number, blocks: number): [number, number, number] {
	// Derive values from index, blocks, and magic constant
	const v1 = ((index ^ L_MAGIC) ^ 16) >>> 0;
	const v2 = ((index ^ L_MAGIC) ^ 32) >>> 0;
	const v3 = ((index ^ L_MAGIC) ^ 64) >>> 0;
	// Return derived indices
	return deriveIndices(D_1, v1, v2, v3, blocks);
}

function ddIndices(
	acc: Uint32Array,
	blocks: number,
	words: number
): [number, number, number] {
	// Derive values from accumulator contents
	const v1 = acc[0] >>> 0;
	const v2 = acc[words >>> 1] >>> 0;
	const v3 = acc[words >>> 2] >>> 0;
	// Return derived indices
	return deriveIndices(D_2, v1, v2, v3, blocks);
}

export function lookup(
	mem: Uint32Array,
	blocks: number,
	words: number,
	size: number,
	mode: "DI" | "DD",
	acc: Uint32Array,
	tmp: Uint32Array,
	mutable: boolean,
	index?: number
): void {
	let i1: number, i2: number, iw: number;
	if (mode === "DI") {
		// Derive data-independent indices
		[i1, i2, iw] = diIndices(index!, blocks);
	} else {
		// Derive data-dependent indices
		[i1, i2, iw] = ddIndices(acc, blocks, words);
	}
	// XOR referenced blocks into accumulator
	xorWords(mem, i1 * words, acc, 0, words);
	xorWords(mem, i2 * words, acc, 0, words);
	// Mixing - Write into tmp, then copy back into acc
	blockMix(acc, 0, tmp, size);
	acc.set(tmp);
	// If mutable, write transformed accumulator to memory
	if (mutable === true) { mem.set(acc, iw * words); }
}

export function traverseInit(blocks: number, t: number, s: number): {
	total: number;
	accumulators: Uint32Array[];
	nDI: number;
	nDD: number;
} {
	// Initialize progress tracking/reporting
	const total = 2 * (t * blocks);
	// Store accumulators from each traversal
	const accumulators: Uint32Array[] = [];
	// Calculate data-independent/dependent ratio
	const diRatio = (100 - s) / 100;
	// Set DI and DD iterations
	const nDI = Math.floor(blocks * diRatio);
	const nDD = blocks - nDI;
	// Return initialized state
	return { total, accumulators, nDI, nDD };
}

export function xorAcc(
	acc: Uint32Array,
	mem: Uint32Array,
	blocks: number,
	words: number,
	size: number,
	ctr: number
): void {
	// Calculate how many blocks to XOR
	const c = Math.max(8, Math.floor(blocks * 0.1));
	// Get accumulator bytes
	const accBytes = new Uint8Array(acc.buffer, acc.byteOffset, size);
	// Derive indices for this traversal
	const indices: number[] = [];
	{
		// Initialize BLAKE3 hasher
		const h = blake3.create({ dkLen: c * 4 });
		// Absorb domain byte
		h.update(Uint8Array.from([D_3]));
		// Encode and absorb traversal counter
		const t = new Uint8Array(4);
		t[0] = ctr & 0xFF, t[1] = (ctr >>> 8) & 0xFF;
		t[2] = (ctr >>> 16) & 0xFF, t[3] = (ctr >>> 24) & 0xFF;
		h.update(t);
		// Absorb accumulator, get digest
		h.update(accBytes);
		const d = h.digest();
		h.destroy();
		// Extract indices and modulo by blocks
		const d32 = new Uint32Array(d.buffer, d.byteOffset, c);
		for (let i = 0; i < c; i++) { indices.push(d32[i] % blocks); }
	}
	// Expand accumulator to c blocks
	// Initialize BLAKE3 hasher
	const h = blake3.create({ dkLen: size * c });
	// Absorb domain byte
	h.update(Uint8Array.from([D_4]));
	// Absorb accumulator, get digest
	h.update(accBytes);
	const d = h.digest();
	h.destroy();
	// XOR expansion into memory blocks at derived indices
	const expanded = new Uint32Array(d.buffer, d.byteOffset, words * c);
	for (let i = 0; i < c; i++) {
		xorWords(expanded, words * i, mem, indices[i] * words, words);
	}
}

export function accInit(
	mem: Uint32Array,
	blocks: number,
	words: number
): Uint32Array {
	// Initialize accumulator from last block
	const acc = new Uint32Array(words);
	acc.set(mem.subarray((blocks - 1) * words, blocks * words));
	// Return new accumulator
	return acc;
}

export function traverseOutput(accumulators: Uint32Array[], size: number) {
	// Create data buffer for accumulators
	const data = new Uint8Array(size * accumulators.length);
	// Concatenate all accumulators
	let off = 0;
	for (const acc of accumulators) {
		data.set(new Uint8Array(acc.buffer, acc.byteOffset, size), off);
		off += size;
	}
	// Initialize BLAKE3 hasher
	const h = blake3.create({ dkLen: size });
	// Absorb domain byte
	h.update(Uint8Array.from([D_5]));
	// Absorb data
	h.update(data);
	// Get hash digest
	const d = h.digest();
	h.destroy();
	// Zero out accumulators
	for (const acc of accumulators) {
		acc.fill(0);
	}
	// Return BLAKE3 output
	return d;
}
