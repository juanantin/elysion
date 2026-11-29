# ELYSION test launch: checklist

A test launch is a real, small city on Elysium: a throwaway test token launched on Montra, the
real contracts, the real keeper and the real site, with small amounts of HYPE. It proves every
step before $ELYSION itself launches. Everything is done from **your own wallet**; nobody,
Claude included, ever needs your private key or seed phrase. The contracts are **not audited**:
only put in what you are happy to lose.

What was already checked (29 Nov 2026), on a local copy of live Elysium:
- launch a test token on Montra;
- deploy the whole city from `/launch`;
- hand the fee stream to the vault;
- found a home through the site;
- keeper: record prices, collect fees, buy;
- swaps fill at 99.9% of the oracle's price; a five-token order uses 1.6M of its 4M gas budget.

The test launch checks the parts a local copy can't: your wallet, the live RPCs, the hosting and
the keeper on GitHub.

## Cost

About **2 to 3 HYPE** in all (~$130–200 at $66):
- gas: deploys cost under 0.05 HYPE (Elysium gas is ~0.5 gwei);
- the test token's first buy;
- a few trades so the city earns some tax.

The trades' fees go to the test city, so you get part of them back as rewards on your test homes.

## Before (once)

1. **Wallet on Elysium through Kinetiq's RPC.** In your wallet's network settings for Elysium
   (chain id 99901) set the RPC to `https://rpc.elysium.kinetiq.xyz`.
   - Montra's RPC (`rpc.montramarkets.xyz`) only carries Montra's own transactions and refuses
     new contracts.
   - Volta's RPC is closed.
2. **Check that sends go through.** Send **0.001 HYPE to yourself** with that RPC and wait for it
   to land (a minute at most). If it never lands, stop and tell Claude: Elysium's sequencer may
   only take transactions from a few parties. The other route is posting through Elysium's
   inbox on HyperEVM, which needs a small script.
3. **HYPE on Elysium.** Keep about 3 HYPE in that wallet (bridge from HyperEVM in the Montra
   app's Bridge).
4. **Ops wallet.** Any address you control receives the 15% ops share. For the test your own
   wallet is fine; for the real launch use a 2-of-3 Safe.
5. **Keeper wallet.** Create a **new, empty** wallet just for the keeper and send it 0.2 HYPE.
   - Add its private key in GitHub → `juanantin/elysion` → Settings → Secrets and variables →
     Actions → New repository secret, named `KEEPER_PRIVATE_KEY`. That secret is the only
     place the key goes.
   - The keeper wallet has no special rights; it only pays gas.
6. **Website.** The site must be online to reach `/launch`. Two options:
   - import `juanantin/elysion` in Vercel (root = repo root; `vercel.json` builds `web/`) and
     add elysion.world;
   - or ask Claude to run it locally for you.

## Launch day (about 1 hour)

1. **Launch the test token on montramarkets.xyz** from your wallet:
   - name e.g. "Elysion Test", symbol **ETEST**;
   - pair **HYPE**;
   - fee tier: **10%** for the test. A city's tax is the fee, so a few small trades give it
     enough to buy; the real $ELYSION gets the tier you choose then;
   - creator route **"Your wallet"**. Not "holders", not a split: the city needs the stream;
   - anti-snipe: off;
   - a small first buy (0.5 HYPE).

   Copy the token's address.
2. **Open `/launch`** on the site and connect the same wallet. Fill in:
   - **Token address** → *Check the token on Montra*: it must show ✓ (paired with HYPE, fees to
     your wallet);
   - **Ops wallet**: your own or the Safe;
   - **Admin**: your wallet (default);
   - **Building opens**: about 20 minutes from now. The 6-hour early bird starts there;
   - **Smallest / largest buy**: **2 / 10 USD** for the test (real launch: 20 / 150);
   - **Timelock delay**: **1 hour** for the test, so you can try the last step the same day
     (real launch: 48).
3. **Press Run on each step in order.** Each one is a wallet confirmation, about 12 in all.
   - You can close the page and come back; it remembers where you are.
   - *Hand the fee stream to the vault* is **irreversible**: type `SEND` to enable it. Fees
     already earned move with it.
4. **Press "Check everything".** Every line should show ✓, except "Building is not open yet"
   until the start time.
5. **Send Claude the `REHEARSAL = { … }` snippet** the page shows. Claude puts it in the site
   and pushes; the test city then opens at `/?city=rehearsal`.
6. **Start the keeper.**
   - GitHub → Settings → Secrets and variables → Actions → *Variables* → `ELYSION_VAULT` = the
     vault address.
   - Then Actions → *keeper* → *Run workflow* once and read the log. It should record prices,
     collect fees and say whether it bought.
   - For a steady beat, set up cron-job.org to start it every 10 minutes (see the comment at
     the top of `.github/workflows/keeper.yml`).

## What to try in the test city

Do these with small amounts, and tell Claude anything odd (with a screenshot):

- [ ] **Found a home** in each colony you like (Found → colony → style → Approve once → Found).
  The burn is about $40 of ETEST during the early bird.
- [ ] **Trade ETEST** a few times on Montra (buy 0.3 HYPE, sell it back): the *Tax collected*
  number rises after the keeper's next run.
- [ ] **Supply run.**
  - Once there is at least $2 of tax and at least one home, the keeper buys the colonies'
    tokens. The Oracle panel shows "A supply ship docked…" and the ship flies on the map.
  - The Treasury page has a *Buy* button too: anyone may trigger it.
- [ ] **Share link.** Open `/?city=rehearsal&home=1` in another browser or on your phone.
- [ ] **Phone.** Open the test city on your phone, connect with the wallet app's browser, look
  around and found a home.
- [ ] **After the 6-hour early bird**, the early-bird pools are shared out. On *My Homes* each
  home shows its pending USD: press **Claim**, the tokens arrive in your wallet, and the
  home's level rises once it has claimed $5.
- [ ] **The Games.** On Sunday 20:00 Rome time the week closes. The colony with the most new
  homes wins the street pool, bought in its token at the next supply run.
- [ ] **After 1 hour**, back on `/launch`, run the last step *Finish: the timelock takes the
  prices*.
- [ ] **Ops share.** Once it is worth $25, the keeper pays it to the ops wallet (or press the
  button on Treasury).

## Known limits to keep in mind

- **Prices are recorded by the keeper.** Montra has no price history, so the oracle keeps its
  own 30-minute averages from the keeper's runs.
  - If the keeper stops, prices go stale: building still works, but buys fall back to old
    references.
  - Keep the keeper running every 10 minutes.
- **The public RPC limits requests.** On a busy day the site may load slowly. A free API key
  from conduit.xyz (Kinetiq's RPC provider) would lift that later.
- **MONTRA and BLOB pay their holders in KNTQ.** The vault holds them, and their holder rewards
  (if any) stay in the vault for now. Only HYPE rewards become new tax.
- **HYPE's dollar price** comes from the HYPE/USDC pool on Elysium (USDC = $1). Its average
  is a stored reference, so it can't be pushed around within one transaction.

## After the test

Tell Claude how it went. Then, for the real launch:
1. choose the fee tier and anti-snipe for $ELYSION;
2. set buy sizes of $20 / $150 and a 48-hour timelock;
3. upload the NFT art to IPFS and call `setArt` (see `nft/README.md`);
4. Claude sets `LIVE` in `web/lib/config.ts`; the test city stays at `/?city=rehearsal`.

Claude still recommends a professional audit before real money goes in.
