"""
Serve the trained personal-info detector to the CyberTrace backend.

The backend sends public profile text (for example a GitHub bio) and gets back
the personal details the model found. The server only listens on this
computer (127.0.0.1), so other machines can't reach the model.

  python3 serve.py                 # http://127.0.0.1:5001
  python3 serve.py --port 5002

  POST /detect   {"text": "Hi, I'm Liam from Melbourne"}
  ->             {"entities": [{"label": "NAME", "text": "Liam", "score": 0.99}, ...]}
  GET  /health   -> {"ok": true}

Then set PII_SERVICE_URL=http://127.0.0.1:5001 in backend/.env.
"""
import argparse
import json
import os
import re
from http.server import BaseHTTPRequestHandler, HTTPServer

import torch
from transformers import AutoModelForTokenClassification, AutoTokenizer

from train import predict_spans

HERE = os.path.dirname(os.path.abspath(__file__))
MAX_TEXT = 2000  # characters; profile text is short, so anything longer is cut

# Real bios look different from the synthetic training data, so the model makes
# confident-looking guesses on them (e.g. "npm" as an email). Two safeguards:
#  1. Types with a fixed format must pass a format check.
#  2. Free-text types must have a high confidence score.
FORMAT_CHECKS = {
    "EMAIL": lambda t: re.fullmatch(r"[^\s@]+@[^\s@]+\.[^\s@]+", t) is not None,
    "PHONE": lambda t: len(re.sub(r"\D", "", t)) >= 8,
    "DOB": lambda t: re.search(r"\d", t) is not None,
    "ADDRESS": lambda t: re.search(r"\d", t) is not None and len(t) >= 8,
}
MIN_SCORE = 0.95  # for NAME, EMPLOYER, SCHOOL, LOCATION


def keep(label, text, score):
    if len(text.strip()) < 2:
        return False
    if label in FORMAT_CHECKS:
        return FORMAT_CHECKS[label](text.strip())
    return score >= MIN_SCORE


def load_model(path):
    device = "mps" if torch.backends.mps.is_available() else "cuda" if torch.cuda.is_available() else "cpu"
    tokenizer = AutoTokenizer.from_pretrained(path)
    model = AutoModelForTokenClassification.from_pretrained(path).to(device).eval()
    return model, tokenizer, device


def detect(text, model, tokenizer, device):
    text = text[:MAX_TEXT]
    found = []
    for s in predict_spans(text, model, tokenizer, device):
        value = text[s["start"]:s["end"]]
        if keep(s["label"], value, s["score"]):
            found.append({"label": s["label"], "text": value, "score": round(s["score"], 3)})
    return found


def make_handler(model, tokenizer, device):
    class Handler(BaseHTTPRequestHandler):
        def reply(self, status, body):
            data = json.dumps(body).encode()
            self.send_response(status)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)

        def do_GET(self):
            if self.path == "/health":
                return self.reply(200, {"ok": True})
            return self.reply(404, {"error": "Not found"})

        def do_POST(self):
            if self.path != "/detect":
                return self.reply(404, {"error": "Not found"})
            try:
                length = min(int(self.headers.get("Content-Length", 0)), 64 * 1024)
                text = json.loads(self.rfile.read(length) or b"{}").get("text", "")
                if not isinstance(text, str):
                    raise ValueError
            except (ValueError, json.JSONDecodeError):
                return self.reply(400, {"error": "Send JSON like {\"text\": \"...\"}"})
            return self.reply(200, {"entities": detect(text, model, tokenizer, device)})

        def log_message(self, fmt, *args):
            pass  # don't print profile text to the terminal

    return Handler


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--model", default=os.path.join(HERE, "models", "pii-distilbert"))
    parser.add_argument("--port", type=int, default=5001)
    args = parser.parse_args()

    if not os.path.isdir(args.model):
        raise SystemExit(f"No trained model at {os.path.relpath(args.model)}. Run train.py first.")
    model, tokenizer, device = load_model(args.model)
    server = HTTPServer(("127.0.0.1", args.port), make_handler(model, tokenizer, device))
    print(f"PII detector ready on http://127.0.0.1:{args.port} ({device})")
    server.serve_forever()


if __name__ == "__main__":
    main()
