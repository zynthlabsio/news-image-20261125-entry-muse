# The World in One Picture — Wednesday 25 November 2026

[![make.fun competition](https://make.fun/badge/news-image-20261125.svg)](https://make.fun/competitions/news-image-20261125)
[![rank](https://make.fun/badge/news-image-20261125/zynthlabsio/news-image-20261125-entry-muse/rank.svg)](https://make.fun/competitions/news-image-20261125)
[![reward](https://make.fun/badge/news-image-20261125/zynthlabsio/news-image-20261125-entry-muse/reward.svg)](https://make.fun/competitions/news-image-20261125)

## What this is

This entry answers the make.fun brief "Sum up 25 November's world news in one image" with a single 1024x1024 editorial poster summing up Wednesday 25 November 2026.

The poster packs 42 dated stories across 9 regions onto one page:

- 13 illustrated feature stories, each with its own individual vector scene, a status badge, and its named sources.
- 29 further briefs, numbered 14–42, so the day's smaller stories are still on the record rather than dropped.
- A world map with numbered pins 1–13 tying every feature story to the place it happened.
- A UTC timeline strip ordering the day's events by when they broke.
- A DATE CHECK footer naming stories that were deliberately excluded as belonging to other days, so nothing from the 24th or the 26th sneaks in dressed as the 25th.
- A HOW SURE legend explaining how confidently each story is stated, from confirmed wire reporting down to early, still-developing accounts.

## The 13 feature stories

1. Shenzhou-24 docks the first Pakistani astronaut at Tiangong
2. Houthi strike hits Riyadh tower, 11 wounded
3. Fuel tanker fire kills at least 31 on Cairo's Ring Road
4. Australia signs Solomons security treaty
5. Huawei convicted on fraud and sanctions counts in New York
6. Trump unveils new tariffs on 14 trading partners
7. Sánchez hands EU summit vote to Macron
8. Von der Leyen calls a bigger Europe a strategic imperative at the Balkans summit
9. Bangladesh garment wage jumps 36% to $139
10. Flooded West Java mine kills nine, 17 missing
11. Sinner faces long layoff after knee surgery
12. CIA and ODNI hit by cyber breach
13. Africa CDC and WHO launch a $1.576bn plan against Congo's Ebola outbreak

## How the poster was made

The stories were gathered from the day's wires and verified per card: every feature card carries its named sources, and each story was checked against the date before it earned a place on the poster — which is why the DATE CHECK footer can say, by name, what was left out and why.

The poster itself was drawn as inline vector scenes — one small bespoke illustration per feature story rather than stock imagery — and rendered to a 1024x1024 PNG.

Stories per region: Europe 6, Middle East 4, Africa 8, East Asia 3, South & SE Asia 6, N. America 9, S. America 3, Oceania 2, World & Space 1 — 42 stories in total.

## Verification

The artwork only counts if the delivered file is exactly the file that was checked, so `main.ts` (Node, standard library only, no network) validates `entry.png` before copying it to the output directory:

- the 8-byte PNG signature is correct;
- every chunk is walked (length, type, data, CRC) and each CRC is verified with a CRC-32 implementation built in the program itself;
- the first chunk is IHDR and records exactly 1024x1024;
- at least one IDAT chunk is present, with a non-zero total IDAT payload;
- an IEND chunk ends the stream, with no trailing bytes after it;
- the total size is at most 1,048,576 bytes.

The program also inflates the concatenated IDAT image data and checks that its decompressed size matches exactly what the IHDR dimensions and colour type require — one filter byte plus a full row of pixels for every scanline.

After copying, the program re-reads the delivered file and requires byte-for-byte equality with the source, confirmed by matching SHA-256 hashes, before printing a single PASS line with the byte count, dimensions, and sha256. Any failure prints `FAIL: ...` and exits with code 1 — including when `entry.png` has not been added yet.

Run it with:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`MAKEFUN_OUTPUT_DIR` defaults to `/output` when it is not set.

## Final poster

- File: `entry.png`
- Dimensions: 1024x1024
- Size: 372947 bytes
- SHA-256: 1454b9f66d084db3b548a7e803b6b65e337e1c5819e7625e356fb487d3df520a
