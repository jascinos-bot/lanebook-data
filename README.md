# LaneBook data

A small, public snapshot of League of Legends statistics for 18 champion and role combinations. The reader selects the active 16 on the device. This repository contains the data updater and aggregated statistics only. Keep the LaneBook HTML, its source archive and personal backups out of the repository.

## Data

- [OP.GG](https://op.gg/lol/champions) supplies overall win rate, listed core paths, boots and skill priorities for global Diamond+ ranked Solo/Duo. See [OP.GG’s data guidance](https://help.op.gg/hc/en-us/articles/31091405109401-Can-I-use-OP-GG-data).
- [Riot Data Dragon](https://developer.riotgames.com/docs/lol#data-dragon) supplies the client patch used to check those pages. The local guide fetches the public Riot catalogues separately.
- A row's `bp` gives pick rate in hundredths of one percent, `games` gives its listed count, and `win` gives the overall champion win rate in the same units. A core path includes any early component shown by OP.GG. A skill priority of `132` means Q, E, W. The tables can represent different subsets of games. Avoid mixing denominators or interpreting popularity as a higher chance of winning.

## Refresh

The repository name is `lanebook-data`. Use the `main` branch, with `latest.json` at its root. The included GitHub Actions workflow uses the standard Linux runner at 05:27 UTC daily and supports **Actions → LaneBook data → Run workflow**. Timing can vary. The workflow uses GitHub’s built-in repository token with permission to update content. It has no personal token, paid API or dependency installation.

The script checks the public patch list, then reads the item and skill pages in sequence, with a delay between requests. It stops on an HTTP failure, a patch mismatch or unexpected data. A failed run preserves the last complete snapshot. If Riot and OP.GG disagree during a patch rollout, allow the next scheduled run to try again. Repeated parsing failures may mean a page layout or filter has changed. Check the relevant champion page and update the parser before resuming publication.

To test locally with Node 22 or later, run `node --test test.cjs`. To request a fresh snapshot, run `node refresh.cjs` once. The script writes `latest.json` atomically. The workflow commits that file alone. The `asOf` value is the UTC time the complete set was checked.

LaneBook is an independent project. Riot Games and OP.GG do not endorse it. League of Legends and associated names belong to Riot Games.
