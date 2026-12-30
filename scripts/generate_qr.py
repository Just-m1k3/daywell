#!/usr/bin/env python3
"""Generate a dependency-free version 3-L QR code for the Daywell site."""

from pathlib import Path
import sys


DEFAULT_URL = "https://just-m1k3.github.io/daywell/"
OUTPUT = Path(__file__).resolve().parents[1] / "daywell-qr.svg"
SIZE = 29
DATA_CODEWORDS = 55
ECC_CODEWORDS = 15


def gf_multiply(left, right):
    product = 0
    while right:
        if right & 1:
            product ^= left
        right >>= 1
        left <<= 1
        if left & 0x100:
            left ^= 0x11D
    return product


def polynomial_multiply(left, right):
    result = [0] * (len(left) + len(right) - 1)
    for i, a in enumerate(left):
        for j, b in enumerate(right):
            result[i + j] ^= gf_multiply(a, b)
    return result


def error_correction(data):
    generator = [1]
    root = 1
    for _ in range(ECC_CODEWORDS):
        generator = polynomial_multiply(generator, [1, root])
        root = gf_multiply(root, 2)
    remainder = list(data) + [0] * ECC_CODEWORDS
    for index in range(len(data)):
        factor = remainder[index]
        if factor:
            for offset, coefficient in enumerate(generator):
                remainder[index + offset] ^= gf_multiply(coefficient, factor)
    return remainder[-ECC_CODEWORDS:]


def append_bits(bits, value, count):
    bits.extend((value >> shift) & 1 for shift in range(count - 1, -1, -1))


def encode_data(text):
    payload = text.encode("utf-8")
    if len(payload) > 53:
        raise ValueError("Version 3-L QR codes support at most 53 UTF-8 bytes.")
    bits = []
    append_bits(bits, 0b0100, 4)
    append_bits(bits, len(payload), 8)
    for byte in payload:
        append_bits(bits, byte, 8)
    capacity = DATA_CODEWORDS * 8
    bits.extend([0] * min(4, capacity - len(bits)))
    bits.extend([0] * ((-len(bits)) % 8))
    data = [
        sum(bits[offset + bit] << (7 - bit) for bit in range(8))
        for offset in range(0, len(bits), 8)
    ]
    pads = (0xEC, 0x11)
    while len(data) < DATA_CODEWORDS:
        data.append(pads[(len(data) - ((len(bits) + 7) // 8)) % 2])
    return data + error_correction(data)


def make_matrix(codewords):
    modules = [[False] * SIZE for _ in range(SIZE)]
    reserved = [[False] * SIZE for _ in range(SIZE)]

    def set_function(x, y, value):
        if 0 <= x < SIZE and 0 <= y < SIZE:
            modules[y][x] = value
            reserved[y][x] = True

    for center_x, center_y in ((3, 3), (SIZE - 4, 3), (3, SIZE - 4)):
        for dy in range(-4, 5):
            for dx in range(-4, 5):
                distance = max(abs(dx), abs(dy))
                set_function(center_x + dx, center_y + dy, distance not in (2, 4))

    for dy in range(-2, 3):
        for dx in range(-2, 3):
            distance = max(abs(dx), abs(dy))
            set_function(22 + dx, 22 + dy, distance != 1)

    for index in range(SIZE):
        if not reserved[6][index]:
            set_function(index, 6, index % 2 == 0)
        if not reserved[index][6]:
            set_function(6, index, index % 2 == 0)

    first_format = [(8, i) for i in range(6)]
    first_format.extend(((8, 7), (8, 8), (7, 8)))
    first_format.extend((14 - i, 8) for i in range(9, 15))
    second_format = [(SIZE - 1 - i, 8) for i in range(8)]
    second_format.extend((8, SIZE - 15 + i) for i in range(8, 15))
    for x, y in first_format + second_format:
        reserved[y][x] = True
    set_function(8, SIZE - 8, True)

    stream = [bit for word in codewords for bit in
              ((word >> shift) & 1 for shift in range(7, -1, -1))]
    bit_index = 0
    upward = True
    right = SIZE - 1
    while right >= 1:
        if right == 6:
            right -= 1
        for vertical_index in range(SIZE):
            y = SIZE - 1 - vertical_index if upward else vertical_index
            for offset in range(2):
                x = right - offset
                if reserved[y][x]:
                    continue
                value = bit_index < len(stream) and bool(stream[bit_index])
                if (x + y) % 2 == 0:
                    value = not value
                modules[y][x] = value
                bit_index += 1
        upward = not upward
        right -= 2

    format_value = (0b01 << 3) | 0
    remainder = format_value << 10
    for shift in range(14, 9, -1):
        if (remainder >> shift) & 1:
            remainder ^= 0x537 << (shift - 10)
    format_bits = ((format_value << 10) | remainder) ^ 0x5412
    for coordinates in (first_format, second_format):
        for index, (x, y) in enumerate(coordinates):
            modules[y][x] = ((format_bits >> index) & 1) != 0
    modules[SIZE - 8][8] = True
    return modules


def write_svg(text, output):
    matrix = make_matrix(encode_data(text))
    quiet = 4
    extent = SIZE + quiet * 2
    paths = "".join(
        f"M{x + quiet},{y + quiet}h1v1h-1z"
        for y, row in enumerate(matrix)
        for x, dark in enumerate(row)
        if dark
    )
    svg = (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {extent} {extent}" '
        f'width="370" height="370" shape-rendering="crispEdges">'
        f'<rect width="{extent}" height="{extent}" fill="#fff"/>'
        f'<path d="{paths}" fill="#1c352c"/></svg>\n'
    )
    output.write_text(svg, encoding="utf-8")
    return matrix


if __name__ == "__main__":
    url = sys.argv[1] if len(sys.argv) > 1 else DEFAULT_URL
    matrix = write_svg(url, OUTPUT)
    print(f"Wrote {OUTPUT} ({len(matrix)}x{len(matrix)} QR modules)")
