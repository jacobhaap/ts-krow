import { rl32 } from "./utils.ts";

const CHACHA_ROUNDS = 20;

function chacha(
	prev: Uint32Array,
	pi: number,
	data: Uint32Array,
	ii: number,
	dst: Uint32Array,
	oi: number
): void {
	// Original (post-XOR) state y*, 16 little-endian 32 bit words
	const y00 = prev[pi++] ^ data[ii++], y01 = prev[pi++] ^ data[ii++];
	const y02 = prev[pi++] ^ data[ii++], y03 = prev[pi++] ^ data[ii++];
	const y04 = prev[pi++] ^ data[ii++], y05 = prev[pi++] ^ data[ii++];
	const y06 = prev[pi++] ^ data[ii++], y07 = prev[pi++] ^ data[ii++];
	const y08 = prev[pi++] ^ data[ii++], y09 = prev[pi++] ^ data[ii++];
	const y10 = prev[pi++] ^ data[ii++], y11 = prev[pi++] ^ data[ii++];
	const y12 = prev[pi++] ^ data[ii++], y13 = prev[pi++] ^ data[ii++];
	const y14 = prev[pi++] ^ data[ii++], y15 = prev[pi++] ^ data[ii++];
	// Copy y* into the ChaCha state x*
	let x00 = y00, x01 = y01, x02 = y02, x03 = y03;
	let x04 = y04, x05 = y05, x06 = y06, x07 = y07;
	let x08 = y08, x09 = y09, x10 = y10, x11 = y11;
	let x12 = y12, x13 = y13, x14 = y14, x15 = y15;
	// ChaCha double rounds (RFC 8439, 2.3) column round then diagonal round
	// Quarter rounds (RFC 8439 2.1) with rotates 16, 12, 8, 7
	for (let i = 0; i < CHACHA_ROUNDS; i += 2) {
		// Column round
		x00 = (x00 + x04) | 0, x12 ^= x00, x12 = rl32(x12, 16);
		x08 = (x08 + x12) | 0, x04 ^= x08, x04 = rl32(x04, 12);
		x00 = (x00 + x04) | 0, x12 ^= x00, x12 = rl32(x12, 8);
		x08 = (x08 + x12) | 0, x04 ^= x08, x04 = rl32(x04, 7);
		// QR(x01, x05, x09, x13)
		x01 = (x01 + x05) | 0, x13 ^= x01, x13 = rl32(x13, 16);
		x09 = (x09 + x13) | 0, x05 ^= x09, x05 = rl32(x05, 12);
		x01 = (x01 + x05) | 0, x13 ^= x01, x13 = rl32(x13, 8);
		x09 = (x09 + x13) | 0, x05 ^= x09, x05 = rl32(x05, 7);
		// QR(x02, x06, x10, x14)
		x02 = (x02 + x06) | 0, x14 ^= x02, x14 = rl32(x14, 16);
		x10 = (x10 + x14) | 0, x06 ^= x10, x06 = rl32(x06, 12);
		x02 = (x02 + x06) | 0, x14 ^= x02, x14 = rl32(x14, 8);
		x10 = (x10 + x14) | 0, x06 ^= x10, x06 = rl32(x06, 7);
		// QR(x03, x07, x11, x15)
		x03 = (x03 + x07) | 0, x15 ^= x03, x15 = rl32(x15, 16);
		x11 = (x11 + x15) | 0, x07 ^= x11, x07 = rl32(x07, 12);
		x03 = (x03 + x07) | 0, x15 ^= x03, x15 = rl32(x15, 8);
		x11 = (x11 + x15) | 0, x07 ^= x11, x07 = rl32(x07, 7);
		// Diagonal round
		// QR(x00, x05, x10, x15)
		x00 = (x00 + x05) | 0, x15 ^= x00, x15 = rl32(x15, 16);
		x10 = (x10 + x15) | 0, x05 ^= x10, x05 = rl32(x05, 12);
		x00 = (x00 + x05) | 0, x15 ^= x00, x15 = rl32(x15, 8);
		x10 = (x10 + x15) | 0, x05 ^= x10, x05 = rl32(x05, 7);
		// QR(x01, x06, x11, x12)
		x01 = (x01 + x06) | 0, x12 ^= x01, x12 = rl32(x12, 16);
		x11 = (x11 + x12) | 0, x06 ^= x11, x06 = rl32(x06, 12);
		x01 = (x01 + x06) | 0, x12 ^= x01, x12 = rl32(x12, 8);
		x11 = (x11 + x12) | 0, x06 ^= x11, x06 = rl32(x06, 7);
		// QR(x02, x07, x08, x13)
		x02 = (x02 + x07) | 0, x13 ^= x02, x13 = rl32(x13, 16);
		x08 = (x08 + x13) | 0, x07 ^= x08, x07 = rl32(x07, 12);
		x02 = (x02 + x07) | 0, x13 ^= x02, x13 = rl32(x13, 8);
		x08 = (x08 + x13) | 0, x07 ^= x08, x07 = rl32(x07, 7);
		// QR(x03, x04, x09, x14)
		x03 = (x03 + x04) | 0, x14 ^= x03, x14 = rl32(x14, 16);
		x09 = (x09 + x14) | 0, x04 ^= x09, x04 = rl32(x04, 12);
		x03 = (x03 + x04) | 0, x14 ^= x03, x14 = rl32(x14, 8);
		x09 = (x09 + x14) | 0, x04 ^= x09, x04 = rl32(x04, 7);
	}
	// Add the original state (y*) to the transformed state (x*), write dst
	dst[oi++] = (y00 + x00) | 0, dst[oi++] = (y01 + x01) | 0;
	dst[oi++] = (y02 + x02) | 0, dst[oi++] = (y03 + x03) | 0;
	dst[oi++] = (y04 + x04) | 0, dst[oi++] = (y05 + x05) | 0;
	dst[oi++] = (y06 + x06) | 0, dst[oi++] = (y07 + x07) | 0;
	dst[oi++] = (y08 + x08) | 0, dst[oi++] = (y09 + x09) | 0;
	dst[oi++] = (y10 + x10) | 0, dst[oi++] = (y11 + x11) | 0;
	dst[oi++] = (y12 + x12) | 0, dst[oi++] = (y13 + x13) | 0;
	dst[oi++] = (y14 + x14) | 0, dst[oi++] = (y15 + x15) | 0;
}

export function blockMix(
	input: Uint32Array,
	ii: number,
	dst: Uint32Array,
	size: number
): void {
	// Divide block size by 128 to derive r
	const r = size / 128;
	// head writes even-numbered outputs, tail writes odd-numbered outputs
	let head = 0, tail = 16 * r;
	// Initialize X with the last input chunk
	for (let i = 0; i < 16; i++) {
		dst[tail + i] = input[ii + (2 * r - 1) * 16 + i];
	}
	// Process r iterations, each handling a pair of input chunks
	for (let i = 0; i < r; i++, head += 16, ii += 16) {
		// Even output chunk
		chacha(dst, tail, input, ii, dst, head);
		// On the first iteration tail holds temporary X
		// After first write, advance tail
		if (i > 0) { tail += 16; }
		// Odd output chunk
		chacha(dst, head, input, ii += 16, dst, tail);
	}
}
