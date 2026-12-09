# Crossword grid maker

Type in a list of answers and it builds a UK-style blocked crossword grid that fits them, with a numbered blank grid for solvers and a filled-in solution.

![Example puzzle](examples/teatime-cryptic-puzzle.png)

## Features

- **Answers and clues:** one row per entry, with an answer box and a clue box underneath. **+ Add answer** adds a row and **−** removes one. Multi-word answers just need spaces (no quotes), and hyphens are kept (`SELF-RAISING` → (4-7)). Enter moves to the next box, and pasting several lines into an answer box adds them as separate rows.
- **Paste a list:** a collapsible text box for bulk entry, one answer per line with `=` and the clue:

  ```
  BANK HOLIDAY = Rely on vacation for this day off
  QUEUE = Line formed by a letter, we hear
  ```

  Clues can also be typed into the puzzle list after generating; they stay in step with the clue boxes.
- **Create with AI** (Claude version only): choose a topic (every answer will relate to it; leave blank for a random one), straight or cryptic clues, difficulty and number of answers; Claude writes the answers and clues, the grid is built with your symmetry and size settings, and any answers that don't fit are dropped.
- **Spreadsheet import:** choose a `.xlsx` (Excel), `.ods` (LibreOffice/OpenOffice) or `.csv` file with answers in column A and clues in column B (an Answer/Clue header row is fine; multi-word answers need no quotes). "Template" downloads a starter workbook. Import replaces the current answers or adds to them.
- **Symmetry:** none, rotational (the UK standard), one plane (left–right or top–bottom) or two planes.
- **Grid size:** auto (smallest that fits) or fixed from 9 × 9 to 25 × 25.
- **Downloads:** puzzle and solution as SVG or PNG (grid plus the clue lists), each as a single-page A4 PDF (grid on top, clues below, scaled to fit), and a two-page printable HTML page.
- **Samples:** "Load a sample" opens the Teatime cryptic 15 × 15 (exact layout) or the original 18 sample answers with cryptic clues.
- **New puzzle:** clears everything to start again (asks for a second tap first).
- **Saving:** named saves under "My crosswords", plus a downloadable save file (`.json`) you can open again with "Open save file". It also reopens your last grid automatically.

Saves are kept in the browser when the page is hosted as a plain website (such as GitHub Pages). When it runs as a Claude artifact they go to your Claude account instead.

## Example

`examples/teatime-cryptic-15x15.json` is a 15 × 15 rotationally symmetric cryptic with 25 answers. Open it with **Open save file**.

## Notes

Every white run in the grid has to be one of your answers, so the grid's shape depends on the list. Symmetric grids need answers that pair up by length (a word and its mirror image need the same number of letters). If some answers won't fit, the app lists them and offers "Try another layout".

## Files

- `index.html` – the whole app in one file; open it in a browser, nothing to install.
- `src/engine.js` – answer parsing, the grid search with symmetry, numbering and checks.
- `src/page.html` – the page: controls, drawing, exports and saving.
- `build.py` – rebuilds `index.html` from `src/` after an edit (`python3 build.py`).
