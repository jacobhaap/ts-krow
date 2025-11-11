export function rl32(x: number, n: number): number {
	return ((x << n) | (x >>> (32 - n)));
}

export function xorWords(
	src: Uint32Array,
	srcOff: number,
	dst: Uint32Array,
	dstOff: number,
	words: number
): void {
	for (let i = 0; i < words; i++) {
		dst[dstOff + i] ^= src[srcOff + i];
	}
}

export function setUint32(offset: number, v: number, dst: Uint8Array): void {
	dst[offset + 0] = v & 0xFF, dst[offset + 1] = (v >>> 8) & 0xFF;
	dst[offset + 2] = (v >>> 16) & 0xFF, dst[offset + 3] = (v >>> 24) & 0xFF;
}

export function blockSize(m: number) {
	// Convert m factor from KiB to bytes
	m = m * 1024;
	// Function to round down to nearest power of two
	function floorPow2(n: number): number {
		if (n < 1 || !Number.isFinite(n)) { return NaN; }
		return 2 ** Math.floor(Math.log2(n));
	}
	// Floored square root of m
	const sqrt = Math.floor(Math.sqrt(m));
	// Apply floorPow2 to sqrt
	const pow2 = floorPow2(sqrt);
	// Divide pow2 by 8, return minimum 128 block size
	return Math.max(pow2 / 8, 128);
}
