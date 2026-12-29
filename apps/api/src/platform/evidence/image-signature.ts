import type { TaskEvidenceMimeType } from "@mainline/contracts";

export function isMatchingImage(content: Buffer, mimeType: TaskEvidenceMimeType): boolean {
  if (mimeType === "image/jpeg") {
    return content.length >= 3 && content[0] === 0xff && content[1] === 0xd8 && content[2] === 0xff;
  }

  if (mimeType === "image/png") {
    return content.length >= 8 && content.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  }

  return content.length >= 12
    && content.subarray(0, 4).toString("ascii") === "RIFF"
    && content.subarray(8, 12).toString("ascii") === "WEBP";
}

/** Only the fixed-size JPEG produced by the portrait editor is stored. */
export function isAvatarImage(url: string): boolean {
  const encoded = url.slice("data:image/jpeg;base64,".length);
  const content = Buffer.from(encoded, "base64");
  if (!isMatchingImage(content, "image/jpeg") || content.toString("base64") !== encoded
    || content.readUInt16BE(content.length - 2) !== 0xffd9) return false;

  let square = false;
  for (let pos = 2; pos + 4 < content.length;) {
    if (content[pos] !== 0xff) return false;
    const marker = content[pos + 1];
    const length = content.readUInt16BE(pos + 2);
    if (length < 2 || pos + 2 + length > content.length) return false;
    if (marker === 0xc0 || marker === 0xc2) {
      if (length < 8 || content.readUInt16BE(pos + 5) !== 512 || content.readUInt16BE(pos + 7) !== 512) return false;
      square = true;
    }
    if (marker === 0xda) return square && pos + 2 + length < content.length - 2;
    pos += 2 + length;
  }
  return false;
}
