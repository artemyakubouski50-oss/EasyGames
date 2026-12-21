/**
 * Zero-dependency browser-safe encoder for a standard TON text-comment cell BOC (op = 0x00000000).
 * Produces a base64 BOC compatible with TonConnect `sendTransaction` payload.
 */
function crc16Ccitt(bytes: Uint8Array): number {
  let crc = 0;
  for (let i = 0; i < bytes.length; i++) {
    crc ^= bytes[i] << 8;
    for (let j = 0; j < 8; j++) {
      if (crc & 0x8000) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc;
}

function uint8ToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

/**
 * Encodes an ASCII/UTF-8 text comment (up to 120 bytes) into a single-cell TON BOC base64 payload.
 */
export function buildTextCommentBoc(comment: string): string {
  const encoder = new TextEncoder();
  const textBytes = encoder.encode(comment).slice(0, 120);

  // Cell payload: 4-byte zero opcode (text comment) + UTF-8 text bytes
  const dataBytes = new Uint8Array(4 + textBytes.length);
  dataBytes.set(textBytes, 4);

  const d1 = 0x00; // 0 refs, ordinary cell, level 0
  const d2 = dataBytes.length * 2; // byte-aligned length: floor(bits/8) + ceil(bits/8) = 2 * len

  // Standard serialized BOC (magic B5EE9C72, flags = has_idx=0, has_crc32c=0, has_cache_bits=0, size=1)
  const cellLen = 2 + dataBytes.length;
  const header = new Uint8Array([
    0xb5, 0xee, 0x9c, 0x72, // magic
    0x01, // has_idx(0) | has_crc32c(0) | has_cache_bits(0) | flags(0) | size_bytes(1)
    0x01, // off_bytes = 1
    0x01, // cells = 1
    0x01, // roots = 1
    0x00, // absent = 0
    cellLen, // tot_cells_size (1 byte)
    0x00, // root[0] = 0
  ]);

  const boc = new Uint8Array(header.length + cellLen);
  boc.set(header, 0);
  boc[header.length] = d1;
  boc[header.length + 1] = d2;
  boc.set(dataBytes, header.length + 2);

  // Note: CRC16 is exported indirectly if ever needed; TonConnect accepts standard BOC without crc32c.
  void crc16Ccitt;
  return uint8ToBase64(boc);
}
