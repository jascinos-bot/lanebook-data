# LaneBook data

A small, public snapshot of League of Legends statistics for 23 champion and role combinations. It covers nine Top, six Bot, four Jungle and four Mid guides. The Bot picks are Caitlyn, Corki, Draven, Kai’Sa, Miss Fortune and Zeri. The reader selects the active 16 on the device. This repository contains the data updater and aggregated statistics only. Keep the LaneBook HTML, its source archive and personal backups out of the repository.

## Data

- [OP.GG](https://op.gg/lol/champions) supplies overall win rate, listed core paths, boots and skill priorities for global Diamond+ ranked Solo/Duo. See [OP.GG’s data guidance](https://help.op.gg/hc/en-us/articles/31091405109401-Can-I-use-OP-GG-data).
- [Riot Data Dragon](https://developer.riotgames.com/docs/lol#data-dragon) supplies the client patch used to check those pages. The local guide fetches the public Riot catalogues separately.
- A row's `bp` gives pick rate in hundredths of one percent, `games` gives its listed count, and `win` gives the overall champion win rate in the same units. A core path includes any early component shown by OP.GG. A skill priority of `132` means max 1 first, then 3, then 2. The tables can represent different subsets of games. Avoid mixing denominators or interpreting popularity as a higher chance of winning.

## Refresh

The local HTML reads `latest.json` from the `main` branch of `lanebook-data`. **Patch → Check now** downloads the latest published data. The HTML also checks when opened or revisited after six hours. The last valid data remains available offline.

On GitHub, **Actions → LaneBook data → Run workflow** collects a fresh snapshot. The daily schedule on `main` requests a refresh at 05:27 UTC even when the PC is off. GitHub may start a run later. The standard Linux runner uses GitHub’s built-in repository token to update the data file. No personal token, paid API or dependency installation is needed.

The script checks the public patch list, then reads the item and skill pages in sequence, with a delay between requests. It stops on an HTTP failure, a patch mismatch or unexpected data. A failed run preserves the last complete snapshot. If Riot and OP.GG disagree during a patch rollout, try again after both show the same patch. Repeated parsing failures may mean a page layout or filter has changed. Check the relevant champion page and update the parser before resuming publication.

To test locally with Node 22 or later, run `node --test test.cjs`. To request a fresh snapshot, run `node refresh.cjs` once. The script writes `latest.json` atomically. The workflow commits that file alone. The `asOf` value is the UTC time the snapshot was collected. A second check on the same day skips the commit if the data is identical.

## Guide for the next maintainer

**Changing the four visible picks?** Use the Top or Bot lane pool in LaneBook settings for an existing reserve. For a permanent new guide, open Settings → Source ZIP for AI and read README.md, START-HERE.md and the relevant role guide (BOT.md or ADD-TOP.md) there. The local app applies numbered changes in top/ through roster.js. It stores the active pool and personal notes on the device. Keep them private.

**How the data reaches the app**

1. `validate.cjs` defines the supported Riot IDs, roles, source URLs and exact JSON format. The reader in the app is a copy named `feed-protocol.js`.
2. `refresh.cjs` reads the Riot version and OP.GG pages for every ID, including reserves. It validates all rows before replacing `latest.json`. The workflow in `.github/workflows/refresh.yml` tests before and after collection and commits only that snapshot.
3. The connected HTML reads [latest.json on main](https://raw.githubusercontent.com/jascinos-bot/lanebook-data/main/latest.json) and compares trends to its bundled `patch-base.json`. The local picker selects 16 guides. This repository has no active-slot settings.

### Adding a new champion

- Add the Riot ID and role to the roster in `validate.cjs`. Keep the outgoing champion if it remains a reserve. Check the OP.GG slug and display name in `refresh.cjs`. Update the expected count and coverage in `test.cjs`.
- The old snapshot has the old ID set. For this one-time migration, run `node -e "const t=require('./refresh.cjs'); t.collect().then(d=>t.publish(d,'./staging'))"` after creating an empty staging directory. Validate the patch and date against the old file. Replace `latest.json` with the verified staging copy, then run `node --test test.cjs`. Keep staging files out of Git. Ordinary updates use `node refresh.cjs`.
- Copy the validator into the local source, rebuild the baseline with `snapshot.cjs` as described in PATCHES.md, then test and release the matching HTML. The ID set is strict. Older readers will keep their offline data if it differs.
- Review the diff. Commit only public feed files. After publishing, check **Patch → Check now** in the updated app and confirm the new champion appears. For a failed refresh, inspect the first reported champion and patch before retrying. Preserve the last complete snapshot.

LaneBook is an independent project. Riot Games and OP.GG do not endorse it. League of Legends and associated names belong to Riot Games.
