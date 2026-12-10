from __future__ import annotations

import struct
import zlib

PNG_SIGNATURE = b"\x89PNG\r\n\x1a\n"
CHANNELS_BY_COLOUR_TYPE = {2: 3, 6: 4}
BIT_DEPTH = 8
OPAQUE = 255
RGBA = 4
COLOUR_CHANNELS = 3


class PngImage:
    """An 8-bit RGB or RGBA, non-interlaced PNG decoded to RGBA rows."""

    def __init__(self, width: int, height: int, rgba: bytes) -> None:
        self.width = width
        self.height = height
        self.rgba = rgba

    @classmethod
    def decode(cls, data: bytes) -> PngImage:
        """Raises ValueError for a non-PNG, another bit depth or colour type, or an interlaced file."""
        if not data.startswith(PNG_SIGNATURE):
            raise ValueError("The file is not a PNG")
        chunks = _chunks(data)
        width, height, bit_depth, colour_type, _, _, interlace = struct.unpack(">IIBBBBB", chunks[b"IHDR"][0])
        channels = CHANNELS_BY_COLOUR_TYPE.get(colour_type)
        if bit_depth != BIT_DEPTH or channels is None or interlace:
            raise ValueError("Only 8-bit RGB or RGBA non-interlaced PNG files are read")
        raw = zlib.decompress(b"".join(chunks[b"IDAT"]))
        pixels = _Unfilter(width * channels, channels).rows(raw, height)
        return cls(width, height, pixels if channels == RGBA else _with_alpha(pixels))

    def reduced(self, size: int) -> PngImage:
        """A size x size copy, each pixel the alpha-weighted mean of its square block.
        Raises ValueError when size does not divide the width and the height."""
        if self.width % size or self.height % size or self.width // size != self.height // size:
            raise ValueError(f"{size} does not divide a {self.width}x{self.height} image into squares")
        block = self.width // size
        out = bytearray()
        for row in range(size):
            for column in range(size):
                out += self._block_mean(column * block, row * block, block)
        return PngImage(size, size, bytes(out))

    def difference(self, other: PngImage) -> float:
        """Mean absolute difference per channel on premultiplied colour and on alpha, 0 to 255.
        Raises ValueError when the sizes differ."""
        if (self.width, self.height) != (other.width, other.height):
            raise ValueError("The images differ in size")
        mine = _premultiplied(self.rgba)
        theirs = _premultiplied(other.rgba)
        return sum(abs(a - b) for a, b in zip(mine, theirs)) / len(mine)

    def _block_mean(self, left: int, top: int, block: int) -> bytes:
        sums = [0, 0, 0]
        alpha = 0
        for y in range(top, top + block):
            start = (y * self.width + left) * RGBA
            for offset in range(start, start + block * RGBA, RGBA):
                weight = self.rgba[offset + COLOUR_CHANNELS]
                alpha += weight
                for channel in range(COLOUR_CHANNELS):
                    sums[channel] += self.rgba[offset + channel] * weight
        colour = [round(value / alpha) if alpha else 0 for value in sums]
        return bytes(colour + [round(alpha / (block * block))])


class _Unfilter:
    def __init__(self, stride: int, step: int) -> None:
        self._stride = stride
        self._step = step

    def rows(self, raw: bytes, height: int) -> bytes:
        out = bytearray()
        previous = bytearray(self._stride)
        position = 0
        for _ in range(height):
            kind = raw[position]
            line = bytearray(raw[position + 1 : position + 1 + self._stride])
            position += 1 + self._stride
            self._undo(kind, line, previous)
            out += line
            previous = line
        return bytes(out)

    def _undo(self, kind: int, line: bytearray, previous: bytearray) -> None:
        step = self._step
        if kind == 1:
            for i in range(step, len(line)):
                line[i] = (line[i] + line[i - step]) & 0xFF
        elif kind == 2:
            line[:] = bytes((a + b) & 0xFF for a, b in zip(line, previous))
        elif kind == 3:
            for i in range(len(line)):
                left = line[i - step] if i >= step else 0
                line[i] = (line[i] + ((left + previous[i]) >> 1)) & 0xFF
        elif kind == 4:
            for i in range(len(line)):
                left = line[i - step] if i >= step else 0
                upper_left = previous[i - step] if i >= step else 0
                line[i] = (line[i] + _paeth(left, previous[i], upper_left)) & 0xFF
        elif kind != 0:
            raise ValueError(f"Unknown PNG filter type {kind}")


def _paeth(left: int, up: int, upper_left: int) -> int:
    estimate = left + up - upper_left
    to_left = abs(estimate - left)
    to_up = abs(estimate - up)
    to_upper_left = abs(estimate - upper_left)
    if to_left <= to_up and to_left <= to_upper_left:
        return left
    return up if to_up <= to_upper_left else upper_left


def _chunks(data: bytes) -> dict[bytes, list[bytes]]:
    chunks: dict[bytes, list[bytes]] = {}
    position = len(PNG_SIGNATURE)
    while position < len(data):
        length, kind = struct.unpack(">I4s", data[position : position + 8])
        chunks.setdefault(kind, []).append(data[position + 8 : position + 8 + length])
        position += 12 + length
    if b"IHDR" not in chunks or b"IDAT" not in chunks:
        raise ValueError("The PNG has no header or no image data")
    return chunks


def _with_alpha(rgb: bytes) -> bytes:
    out = bytearray()
    for offset in range(0, len(rgb), COLOUR_CHANNELS):
        out += rgb[offset : offset + COLOUR_CHANNELS] + bytes([OPAQUE])
    return bytes(out)


def _premultiplied(rgba: bytes) -> list[float]:
    values: list[float] = []
    for offset in range(0, len(rgba), RGBA):
        alpha = rgba[offset + COLOUR_CHANNELS]
        values += [rgba[offset + channel] * alpha / OPAQUE for channel in range(COLOUR_CHANNELS)]
        values.append(alpha)
    return values
