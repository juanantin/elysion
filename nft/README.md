# ELYSION NFT art

Each home NFT shows the painting of its colony, style and size (compact up to level 2, grand
from level 3) as `image`, an animated viewer as `animation_url` (painting, frame with number,
level, early-bird badge, lanterns, drifting light), and always carries the on-chain drawing as
`image_onchain` (used as `image` until the art is linked).

Build (needs the raw paintings in `assets/gen/`):
    python3 web/scripts/build-nft-art.py      # -> nft/dist/ (art/*.png + index.html)

Publish (Juan, at launch): upload the whole `nft/dist/` folder to IPFS with a pinning service
(Pinata, web3.storage, Filebase…) and keep it pinned. Then, from the wallet that deployed the
NFT, call once:
    setArt("ipfs://<CID>/art/", "ipfs://<CID>/index.html")
It can't be changed afterwards. Check one token's metadata on a marketplace before announcing.
