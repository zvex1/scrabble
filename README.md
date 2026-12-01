# Cheat Sheet Trainer

A Scrabble practice app you can install on your phone. It is built from *The Cheat Sheet NWL23* (© 2024 Mike Baron & Seth Lipkin, free from [cross-tables.com/cs](https://cross-tables.com/cs)). It is a static site with no build step. Once it has loaded, it works offline.

## Modes

| | Mode | What you do |
|---|---|---|
| A | Valid or Phony | Decide whether a 2, a 3 or a J/Q/X/Z 4 is a real word. Fakes are generated, and the app only shows one when the sheet proves it invalid. |
| B | Hooks | Pick every front and back hook for a 2 (to make a 3) or for a J/Q/X/Z 3 (to make a 4). |
| C | Stem + 1 | Find every bingo in TISANE/SATIRE/RETINA + a letter, or name which letters make a bingo. |
| D | Bingo Anagrams | Unscramble the sheet's high-probability 7s and 8s. |
| E | Fill the List | Name every word in a list: 2s, 3s by first letter, J/Q/X/Z words, dumps. |
| F | Dump the Rack | Given a rack with too many vowels, I's or U's, find the sheet word that gets rid of the most. |
| G | Progress | See spaced-repetition stats for every mode, plus backup/restore. |

Every quiz card uses Leitner spaced repetition: a miss comes back in a minute, and a correct answer pushes the card further out (3 days, then 7, 21, 60). Reviews come in random order, mixed with new cards. Progress is stored in `localStorage` on the device.

## Hosting

Any static host works. With GitHub Pages: Settings → Pages → *Deploy from a branch*, then pick the branch and `/ (root)`.

To install on iPhone: open the site in Safari → Share → **Add to Home Screen**.

## Updating

If you change any file, bump `VERSION` in `sw.js`. Installed copies then fetch the new files and reload.
