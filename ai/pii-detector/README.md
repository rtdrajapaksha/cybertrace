# PII detector (CyberTrace AI module)

Finds personal information in public profile text, such as a bio found by a
username scan, and labels each item: `NAME`, `EMAIL`, `PHONE`, `DOB`,
`ADDRESS`, `EMPLOYER`, `SCHOOL`, `LOCATION`. Each item found can become a
`scan_results` row, which the existing rule-based scoring then scores.

> **Scope note.** The Capstone proposal listed ML models as out of scope.
> The lecturer has since approved this module as in scope (confirmed by the
> project owner, Nov 2026). Record it as a scope change in the final report.

## Status (9 Dec 2026)

| Step | File | Status |
| --- | --- | --- |
| Synthetic labelled data | `generate_data.py` | Done, runs with plain Python 3.9+ |
| Scoring (strict span P/R/F1) | `evaluate.py` | Done |
| Regex baseline | `baseline.py` | Done, results below |
| DistilBERT fine-tuning | `train.py` | Done: trained and evaluated (results below) |
| One-click Colab notebook | `train_on_colab.ipynb` | Done: full run saved inside it (about 1 minute on an Apple M4 GPU) |
| Serving to the backend (FastAPI or ONNX) | — | Not started |

## Quick start

```bash
cd ai/pii-detector
python3 generate_data.py      # writes data/train.jsonl, val.jsonl, test.jsonl
python3 baseline.py           # regex baseline on the test set
```

**Easiest: one-click notebook.** Open
[train_on_colab.ipynb in Google Colab](https://colab.research.google.com/github/rtdrajapaksha/cybertrace/blob/main/ai/pii-detector/train_on_colab.ipynb),
choose **Runtime → Change runtime type → T4 GPU**, then **Runtime → Run all**.
It makes the data, scores the baseline, trains the model, builds the
comparison table and chart (`results/`), and saves the model to Google Drive.

Or by hand (Colab terminal or any machine with a GPU):

```bash
pip install -r requirements.txt
python3 generate_data.py
python3 train.py              # add --epochs 1 --limit 300 for a quick CPU smoke test
```

`train.py` prints the same results table as the baseline, so the two can go
side by side in the report.

## How the data is built

- 3,000 fake bios from sentence templates (26 training templates), filled
  with invented names, emails, Australian-format phone numbers, dates,
  addresses, employers, schools and cities. About 1 in 7 bios contains no
  personal info at all.
- Split 80 / 10 / 10 into train / val / test.
- **Fair test set:** the test split uses (1) sentence templates never seen in
  training and (2) names, employers, schools, streets and cities held back
  from training (the last 3 of each list). Train/test overlap for NAME,
  EMPLOYER, SCHOOL and LOCATION is 0.
- **Fixed test set:** the test bios come from their own random seed, so
  changing the training templates never changes the test set.

## Results (test set: 300 bios, 379 items, strict span match)

| Version | What changed | Overall F1: average (range) | Runs |
| --- | --- | --- | --- |
| Regex baseline | Hand-written patterns, no training | 0.567 (fixed) | 1 |
| Model v1 | 12 training templates, 3 school names | 0.581 (0.555–0.601) | 4 |
| **Model v2** | **+12 templates with info mid-line and several items per line, +7 school names** | **0.931 (0.854–0.980)** | 5 |

Regexes score 1.000 on emails, phones, dates and addresses, and 0.000 on
names, employers, schools and places. v2 finds all eight kinds. GPU
training has some randomness, so the score changes a little from run to
run; the notebook keeps one full run (0.925) with its table and chart.

**Error analysis (v1 → v2).** In v1 every email ended its sentence, so the
model learned "the email runs to the end of the line" and swallowed the next
item in new layouts (`Mail: … / Home: …`). It had also seen only 3 school
names, so it missed names with "Grammar" or "TAFE". v2 changed the training
data only; the test templates and names are still never seen in training.

## Limitations to state in the report

- The data is synthetic, so 0.93 is an upper bound. Fixed formats match the
  regexes exactly, so the baseline's 1.000 on emails and phones is
  optimistic too. Real bios are messier (emoji, slang, "call me on
  oh-four...", typos).
- Unfamiliar names get mislabelled: in the notebook's example, "Northside
  Hospital" comes out as a `SCHOOL`, because no training employer is a
  hospital.
- Next improvement: hand-label a small set of realistic, made-up bios as a
  second test set, without using real people's data.
- **Ethics:** don't collect real people's profiles to train on. That is
  personal data and would need university ethics approval.

## Files

- `generate_data.py`: builds the dataset
- `evaluate.py`: strict span scoring, shared by baseline and model
- `baseline.py`: regex detector
- `train.py`: DistilBERT token classifier (BIO tags), saves to `models/`
- `train_on_colab.ipynb`: runs everything on Colab and makes the report table and chart
- `requirements.txt`: only needed for training
- `data/`, `models/`, `results/`: generated, not committed (see `.gitignore`)

## Using the model in CyberTrace

`serve.py` runs the trained model as a small local server that only this
computer can reach (127.0.0.1). The backend sends it the bio from a GitHub
username scan and adds a finding for any personal details it finds.

```bash
python3 serve.py                          # http://127.0.0.1:5001
# then in backend/.env:
PII_SERVICE_URL=http://127.0.0.1:5001
```

Because real bios look different from the synthetic training data, the server
only keeps an item if it passes a format check (email, phone, date of birth,
address) or the model is at least 95% confident (name, employer, school,
location). If the server isn't running, scans still work without it.
