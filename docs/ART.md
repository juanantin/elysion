# ELYSION — art plan (painted isometric sprites)

The world becomes a painted 2.5D isometric map (PixiJS), like Juan's reference: golden-hour
light, white marble, green roofs, lush gardens, tiny people. Every piece is a separate sprite
so the city can be assembled from the chain's state (each home on its plot, its style, its
height) and brought to life with motion.

## Style bible (put at the start of every prompt)
> Isometric game asset, true 2:1 isometric projection seen from the south-east at 30°,
> premium hand-painted 3D render, warm golden-hour sunlight from the left (west), soft long
> shadows falling to the right, white Pentelic marble and ivory limestone, sage-green glazed
> roof tiles, bronze and muted gold details, lush Mediterranean planting (cypress, olive,
> ivy, lavender), calm luxurious Greek-classical meets modern-utopian architecture, crisp
> clean edges, high detail, no text, no logos, isolated on a fully transparent background,
> centred, nothing cropped.

Fixed rules: same camera, same light direction, same scale (1 plot = 128 px wide at 1×), the
object's footprint centred at the bottom of the canvas, transparent background, 1:1 canvas
unless noted. Output PNG with alpha (gpt_image_2_6, quality high, background transparent).

## Asset list (≈130 images; ≈190 credits with re-rolls)

### A. Ground (4K, opaque, 16:9) — 4 images
1. Golden-hour landscape plate of the ring's inner surface: rolling lawns, gravel paths,
   low stone terraces, the land curving up into a hazy sky at the top edge, NO buildings.
2. The same plate at night (moonlight, warm path lamps).
3. Far background strip: the arcaded rim wall rising into haze, distant white towns.
4. Water/canal tile set for Thalassa (lagoon blue, marble edges), tileable.

### B. Landmarks (2K, transparent) — 6 images
Akropolis (Parthenon-scale temple on a five-tier terrace with grand stair); Heliopolis solar
obelisk with a gold ring on a sunlit terrace; Astropolis observatory: domed tholos and three
slender towers with bronze domes; Neapolis open-air theatre with villas around; Kallipolis
glass-and-marble glasshouse in botanical gardens with statues; Thalassa lake temple on an
island with canals.

### C. Homes — 5 colonies × 3 styles × 3 parts = 45 images (1K, transparent)
Each home is stacked from parts so it can grow without limit: **base** (ground floor on its
podium with garden), **floor** (one repeatable middle storey, seamless top and bottom),
**crown** (roof). Styles: Villa (wide modernist marble villa, loggia, pergola, pool),
Tower (slender marble tower with balconies and a bronze-domed observatory crown), Temple
(classical colonnaded house with a pediment roof). Roof/dome colour per colony: Heliopolis
sun-gold, Astropolis dusk slate-blue, Neapolis terracotta, Kallipolis sage green, Thalassa
lagoon teal.

### D. Nature (transparent) — 12 images
Cypress ×3 sizes, olive ×3, umbrella pine ×2, lavender and rosemary bed, ivy-covered pergola,
hedge segment, flowering bougainvillea. (Trees sway in the wind in code.)

### E. Life (transparent sprite sheets, 8 frames each) — 10 images
Walkers in white and ochre linen (4 directions × 2 people), a gardener, a child with a kite,
egrets in flight, a small sailing boat, a gondola-style canal boat, the supply ship (sleek
white-and-gold airship), fountain water loop, a waving bronze-and-sage banner.

### F. Props (transparent) — 14 images
Marble statues ×3, fountain, bench, lamp post (day/night), bronze brazier, market stall,
amphora group, stone stair segment, colonnade segment, gold lantern (invites), plot podium,
Games laurel trophy.

### G. Effects (transparent) — 6 images
Soft cloud puffs ×3, sun rays overlay, sparkles, construction dust puff (new home rises).

### H. Interface (transparent / vector) — 8 images
ELYSION emblem (custom mark, not Elysium's logo), five colony crests, a laurel ornament.

## Motion in code (no extra art)
Trees sway (skew), water shimmers (displacement), walkers follow paths, boats glide, egrets
cross the sky, clouds drift with shadows, banners wave (mesh), smoke and fountain loops,
new homes rise floor by floor with dust, level-ups add a floor with a gold shimmer, supply
ships cross and dock, night lights up windows and lamps, sun glints on domes.
