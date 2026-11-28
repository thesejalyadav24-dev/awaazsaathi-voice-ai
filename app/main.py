
import os
import json
import logging

from pathlib import Path
from datetime import datetime

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field
from google import genai


# --------------------------------------------------
# 1. ENVIRONMENT CONFIGURATION
# --------------------------------------------------

load_dotenv()

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")
GEMINI_MODEL = "gemini-3.8-flash"

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("awaazsaathi")


# --------------------------------------------------
# 2. FASTAPI APPLICATION
# --------------------------------------------------

app = FastAPI(
    title="AwaazSaathi Voice AI",
    description="A multilingual voice-first AI assistant for Bharat.",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# --------------------------------------------------
# 3. LOCAL DATA STORAGE
# --------------------------------------------------

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BASE_DIR / "data"
DATA_DIR.mkdir(parents=True, exist_ok=True)

DATA_FILE = DATA_DIR / "transactions.json"


# --------------------------------------------------
# 4. REQUEST MODELS
# --------------------------------------------------

class TransactionIn(BaseModel):
    kind: str
    amount: float = Field(gt=0)
    note: str = ""


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=4000)
    language: str = "English"


# --------------------------------------------------
# 5. DATA FUNCTIONS
# --------------------------------------------------

def load_data():
    if not DATA_FILE.exists():
        return []

    try:
        return json.loads(
            DATA_FILE.read_text(encoding="utf-8")
        )
    except (json.JSONDecodeError, OSError):
        logger.exception("Could not read transaction data.")
        return []


def save_data(items):
    DATA_FILE.write_text(
        json.dumps(items, ensure_ascii=False, indent=2),
        encoding="utf-8"
    )


# --------------------------------------------------
# 6. FRONTEND ROUTES
# --------------------------------------------------

@app.get("/", include_in_schema=False)
def home():
    return FileResponse(BASE_DIR / "app" / "index.html")


@app.get("/style.css", include_in_schema=False)
def style():
    return FileResponse(BASE_DIR / "app" / "style.css")


@app.get("/app.js", include_in_schema=False)
def javascript():
    return FileResponse(BASE_DIR / "app" / "app.js")


# --------------------------------------------------
# 7. HEALTH CHECK
# --------------------------------------------------

@app.get("/api/health")
def health():
    return {
        "status": "ok",
        "service": "AwaazSaathi Voice AI"
    }


# --------------------------------------------------
# 8. GEMINI AI ASSISTANT
# --------------------------------------------------

@app.post("/api/chat")
def chat(request: ChatRequest):

    if not GEMINI_API_KEY:
        raise HTTPException(
            status_code=500,
            detail="Gemini API key is missing. Check your .env file."
        )

    message = request.message.strip()

    if not message:
        raise HTTPException(
            status_code=400,
            detail="Please enter or speak a question."
        )

    supported_languages = {
        "English",
        "Hindi",
        "Telugu"
    }

    if request.language not in supported_languages:
        raise HTTPException(
            status_code=400,
            detail="Please select English, Hindi, or Telugu."
        )

    instructions = f"""
You are AwaazSaathi, a friendly multilingual voice-first
AI assistant built to reduce digital barriers in India.

The user's preferred language is {request.language}.

Your users may include:
- Farmers
- Rural communities
- Elderly people
- Students
- People with limited digital literacy

YOUR RESPONSIBILITIES:

1. Reply in the user's preferred language.
2. Use simple, natural, conversational language.
3. Keep answers easy to understand when spoken aloud.
4. Explain difficult topics step by step.
5. Help with agriculture, education, government schemes,
   digital services, and everyday questions.
6. Be patient, friendly, and respectful.
7. Ask one clear follow-up question when necessary.
8. Never invent government scheme benefits, eligibility,
   deadlines, or official information.
9. If current information cannot be verified, say so clearly.
10. Never claim to have completed an action that you did not do.

Your goal is to make technology feel as natural as
talking to a helpful person.
"""

    client = None

    try:
        client = genai.Client(api_key=GEMINI_API_KEY)

        response = client.interactions.create(
            model=GEMINI_MODEL,
            input=message,
            system_instruction=instructions,
            store=False
        )

        answer = response.output_text

        if not answer or not answer.strip():
            raise HTTPException(
                status_code=502,
                detail="The AI returned an empty answer. Please try again."
            )

        return {
            "answer": answer.strip(),
            "language": request.language,
            "assistant": "AwaazSaathi"
        }

    except HTTPException:
        raise

    except Exception as error:
        logger.exception("Gemini API request failed.")

        raise HTTPException(
            status_code=502,
            detail=(
                "The AI assistant could not process your request. "
                "Please check your API configuration and try again."
            )
        )

    finally:
        if client is not None:
            client.close()


# --------------------------------------------------
# 9. TRANSACTION ENDPOINTS
# Kept for compatibility with the original project.
# --------------------------------------------------

@app.get("/api/transactions")
def transactions():
    return load_data()


@app.post("/api/transactions")
def add_transaction(item: TransactionIn):

    if item.kind not in ("sale", "expense"):
        raise HTTPException(
            status_code=400,
            detail="Kind must be sale or expense."
        )

    items = load_data()

    record = {
        "id": int(datetime.now().timestamp() * 1000),
        "kind": item.kind,
        "amount": round(item.amount, 2),
        "note": item.note,
        "created_at": datetime.now().isoformat(timespec="seconds")
    }

    items.insert(0, record)
    save_data(items)

    return record


@app.get("/api/summary")
def summary():

    today = datetime.now().date().isoformat()

    items = [
        item for item in load_data()
        if item.get("created_at", "").startswith(today)
    ]

    sales = sum(
        item["amount"]
        for item in items
        if item["kind"] == "sale"
    )

    expenses = sum(
        item["amount"]
        for item in items
        if item["kind"] == "expense"
    )

    return {
        "date": today,
        "sales": round(sales, 2),
        "expenses": round(expenses, 2),
        "balance": round(sales - expenses, 2),
        "count": len(items)
    }
