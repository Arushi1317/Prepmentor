import re
import os
import json
import random
import logging
from groq import Groq

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# ── API key guard — fails immediately on startup if key is missing ────────────
# You never hardcode the key here. Just set it in your terminal before running:
#   Windows PowerShell:  $env:GROQ_API_KEY = "your_key_here"
#   Mac/Linux:           export GROQ_API_KEY=your_key_here
if not os.environ.get("GROQ_API_KEY"):
    raise RuntimeError(
        "GROQ_API_KEY environment variable is not set!\n"
        "PowerShell:  $env:GROQ_API_KEY = 'your_key_here'\n"
        "Mac/Linux:   export GROQ_API_KEY=your_key_here\n"
        "Get a free key at: https://console.groq.com"
    )

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Groq client — reads GROQ_API_KEY from environment automatically
client = Groq()

# ── Question bank ────────────────────────────────────────────────────────────
QUESTION_BANK = {
    "backend": [
        "Explain the difference between SQL and NoSQL databases. When would you choose one over the other?",
        "What is REST and what are the key principles of a RESTful API?",
        "How does indexing work in databases and what are its trade-offs?",
        "Explain the concept of database transactions and ACID properties.",
        "What is the difference between authentication and authorization?",
        "How would you design a URL shortener service? Walk me through your approach.",
        "What is caching and when should you use Redis vs Memcached?",
        "Explain microservices architecture vs monolithic. What are the trade-offs?",
        "How does a load balancer work and what algorithms does it use?",
        "What is the N+1 query problem and how do you solve it?",
        "Explain Docker and containerization. Why is it useful?",
        "What is a message queue and when would you use Kafka or RabbitMQ?",
    ],
    "frontend": [
        "Explain the virtual DOM in React and why it improves performance.",
        "What is the difference between useEffect and useLayoutEffect?",
        "How does the browser render a webpage? Describe the critical rendering path.",
        "What are CSS specificity rules and how does the cascade work?",
        "Explain the difference between == and === in JavaScript.",
        "What is event delegation and why is it useful?",
        "How do you optimize a React app for performance? Name at least 3 techniques.",
        "Explain the concept of closures in JavaScript with an example.",
        "What is the difference between localStorage, sessionStorage, and cookies?",
        "What is CORS and how does it work?",
        "Explain how async/await works under the hood in JavaScript.",
        "What is TypeScript and what advantages does it bring over plain JavaScript?",
    ],
    "data_science": [
        "Explain the bias-variance tradeoff in machine learning.",
        "What is the difference between supervised and unsupervised learning?",
        "How do you handle missing values in a dataset?",
        "Explain precision vs recall. When would you optimize for one over the other?",
        "What is cross-validation and why is it important?",
        "Explain how gradient descent works.",
        "What is overfitting and how do you prevent it?",
        "Explain the difference between bagging and boosting.",
        "What is a confusion matrix and how do you interpret it?",
        "How does PCA (Principal Component Analysis) work?",
        "What is regularization (L1 vs L2) and when do you use each?",
        "Explain the concept of feature engineering with examples.",
    ],
    "devops": [
        "Explain the CI/CD pipeline. What are its stages?",
        "What is Infrastructure as Code? Name tools used for it.",
        "How does Kubernetes work and what problem does it solve?",
        "Explain blue-green deployment vs canary deployment.",
        "What is Docker Compose and when would you use it?",
        "How do you monitor a production system? What metrics matter most?",
        "Explain the difference between horizontal and vertical scaling.",
        "What is a reverse proxy and how is it different from a load balancer?",
        "How do you handle secrets and credentials in a production environment?",
        "Explain the 12-factor app methodology.",
        "What is GitOps and how does it differ from traditional DevOps?",
        "How do you perform a zero-downtime deployment?",
    ],
    "ml_engineer": [
        "What is the difference between a data scientist and an ML engineer?",
        "Explain how you would deploy a machine learning model to production.",
        "What is model drift and how do you detect and handle it?",
        "Explain the MLOps lifecycle.",
        "How do you scale ML inference for high traffic?",
        "What is feature store and why is it important?",
        "Explain distributed training techniques like data parallelism vs model parallelism.",
        "How would you design an A/B testing system for ML models?",
        "What are embeddings and how are they used in ML systems?",
        "Explain transfer learning and when you would use it.",
        "What is quantization in the context of ML models?",
        "How do you handle imbalanced datasets in classification problems?",
    ],
    "mobile": [
        "What is the difference between React Native and Flutter?",
        "Explain the Android Activity lifecycle.",
        "What is state management in mobile apps? Compare Redux vs MobX.",
        "How do you handle offline functionality in a mobile app?",
        "Explain push notifications architecture (FCM/APNs).",
        "What are memory leaks in mobile development and how do you debug them?",
        "How does lazy loading work on mobile apps?",
        "Explain the difference between native and hybrid mobile apps.",
        "How do you handle deep linking in a mobile application?",
        "What is the App Store review process and how do you prepare for it?",
    ],
    "cloud": [
        "Explain the differences between IaaS, PaaS, and SaaS.",
        "What is a VPC and why is it important for cloud security?",
        "Compare AWS Lambda vs EC2. When would you use each?",
        "What is object storage (S3) and how is it different from block storage?",
        "Explain AWS IAM roles, policies, and best practices.",
        "What is auto-scaling and how does it work in AWS?",
        "Explain multi-region architecture and disaster recovery strategies.",
        "What is CloudFormation and how does it compare to Terraform?",
        "How does CDN work and when do you use it?",
        "What is serverless architecture and what are its limitations?",
    ],
    "security": [
        "Explain the OWASP Top 10 vulnerabilities.",
        "What is SQL injection and how do you prevent it?",
        "How does OAuth 2.0 work?",
        "Explain the difference between symmetric and asymmetric encryption.",
        "What is a man-in-the-middle attack and how is it mitigated?",
        "Explain JWT tokens: structure, use cases, and security concerns.",
        "What is a zero-day vulnerability?",
        "How does TLS/SSL work at a high level?",
        "What is CSRF and how do you prevent it?",
        "Explain penetration testing methodologies.",
    ],
}


# ── Pydantic models ──────────────────────────────────────────────────────────
class GetQuestionsRequest(BaseModel):
    role: str
    count: int = 5


class QAPair(BaseModel):
    question: str
    answer: str


class EvaluateRequest(BaseModel):
    role: str
    qa_pairs: List[QAPair]


# ── Helpers ──────────────────────────────────────────────────────────────────
def clean_json_string(raw: str) -> str:
    """
    Robustly extract a JSON object from a string that may contain
    markdown fences, preamble text, or trailing text.
    """
    raw = raw.strip()

    # Remove markdown code fences: ```json ... ``` or ``` ... ```
    raw = re.sub(r'^```[a-zA-Z]*\s*', '', raw)
    raw = re.sub(r'\s*```$', '', raw)
    raw = raw.strip()

    # Extract the outermost JSON object
    brace_start = raw.find('{')
    brace_end = raw.rfind('}')
    if brace_start == -1 or brace_end == -1 or brace_end <= brace_start:
        raise ValueError(f"No JSON object found in response. Raw: {raw[:300]}")

    return raw[brace_start: brace_end + 1]


def build_prompt(role: str, qa_pairs: List[QAPair]) -> str:
    num_q = len(qa_pairs)

    qa_lines = []
    for i, p in enumerate(qa_pairs):
        ans = p.answer.strip()
        if not ans or ans == "(Skipped)":
            ans = "[Candidate skipped this question]"
        qa_lines.append(f"Q{i+1}: {p.question}\nA{i+1}: {ans}")
    qa_block = "\n\n".join(qa_lines)

    pq_example = ",\n    ".join([
        f'{{"question_number": {i+1}, "score": 7, "verdict": "Good", "positives": ["point"], "improvements": ["area"], "ideal_answer_hints": "hint"}}'
        for i in range(num_q)
    ])

    return f"""You are a strict technical interviewer evaluating a {role} candidate.

INTERVIEW TRANSCRIPT ({num_q} questions):

{qa_block}

YOUR TASK: Return a single JSON object. NO markdown. NO explanation. NO text before or after the JSON.

The JSON must have EXACTLY this shape (fill in real values, keep all keys):

{{
  "overall_score": 7,
  "overall_verdict": "Good",
  "summary": "Write 2-3 sentences here about the candidate's overall performance.",
  "hire_recommendation": "Hire",
  "per_question": [
    {pq_example}
  ],
  "strengths": ["strength 1", "strength 2", "strength 3"],
  "growth_areas": ["area 1", "area 2", "area 3"],
  "next_steps": ["action 1", "action 2", "action 3"]
}}

STRICT RULES:
1. per_question MUST contain exactly {num_q} objects — one for each question above, in order.
2. overall_score and every score inside per_question MUST be plain integers (1-10), NOT strings.
3. hire_recommendation must be one of: "Strong Hire", "Hire", "Maybe", "No Hire".
4. overall_verdict must be one of: "Excellent", "Good", "Average", "Needs Improvement".
5. verdict in per_question must be one of: "Excellent", "Good", "Average", "Poor", "Skipped".
6. For skipped questions use score 0 and verdict "Skipped".
7. Return ONLY the JSON object. First character must be {{ and last character must be }}.
"""


# ── Routes ───────────────────────────────────────────────────────────────────
@app.get("/health")
def health():
    return {"status": "ok"}


@app.get("/roles")
def get_roles():
    return list(QUESTION_BANK.keys())


@app.post("/questions")
def get_questions(req: GetQuestionsRequest):
    pool = QUESTION_BANK.get(req.role, QUESTION_BANK["backend"])
    selected = random.sample(pool, min(req.count, len(pool)))
    return {"questions": selected}


@app.post("/evaluate")
def evaluate_interview(req: EvaluateRequest):
    logger.info(f"Evaluate called: role={req.role}, num_pairs={len(req.qa_pairs)}")

    # Guard: at least one real answer
    real_answers = [
        p for p in req.qa_pairs
        if p.answer.strip() and p.answer.strip() != "(Skipped)"
    ]
    if not real_answers:
        raise HTTPException(
            status_code=400,
            detail="No answers were provided. Please answer at least one question before ending the interview."
        )

    prompt = build_prompt(req.role, req.qa_pairs)

    safe_max_tokens = min(500 + len(req.qa_pairs) * 600, 8000)
    logger.info(f"Using max_tokens={safe_max_tokens}")

    raw = ""
    last_error = None

    # Retry up to 3 times in case of transient failures or bad JSON
    for attempt in range(1, 4):
        try:
            logger.info(f"API call attempt {attempt}/3")

            # ── Groq API call ─────────────────────────────────────────────
            message = client.chat.completions.create(
                model="llama-3.3-70b-versatile",   # fast, free, excellent at JSON
                max_tokens=safe_max_tokens,
                messages=[{"role": "user", "content": prompt}]
            )
            raw = message.choices[0].message.content
            # ─────────────────────────────────────────────────────────────

            logger.info(f"Raw response length: {len(raw)} chars")
            logger.info(f"Raw response preview: {raw[:400]}")

            cleaned = clean_json_string(raw)
            result = json.loads(cleaned)

            # ── Coerce types so frontend never crashes ───────────────────
            # FIX: "or 5" replaces 0 with 5 since 0 is falsy — use explicit None check
            raw_score = result.get("overall_score")
            result["overall_score"] = int(raw_score) if raw_score is not None else 5

            per_q = result.get("per_question", [])
            for pq in per_q:
                # FIX: same bug — use explicit None check
                pq_score = pq.get("score")
                pq["score"] = int(pq_score) if pq_score is not None else 0
                if not isinstance(pq.get("positives"), list):
                    pq["positives"] = []
                if not isinstance(pq.get("improvements"), list):
                    pq["improvements"] = []

            # Pad if model returned fewer entries than expected
            expected = len(req.qa_pairs)
            while len(per_q) < expected:
                idx = len(per_q) + 1
                per_q.append({
                    "question_number": idx,
                    "score": 0,
                    "verdict": "Not evaluated",
                    "positives": [],
                    "improvements": ["This question was not evaluated."],
                    "ideal_answer_hints": "N/A"
                })
            result["per_question"] = per_q[:expected]

            # Ensure top-level list fields exist
            for key in ("strengths", "growth_areas", "next_steps"):
                if not isinstance(result.get(key), list):
                    result[key] = []

            logger.info(f"Evaluation success on attempt {attempt}: overall_score={result.get('overall_score')}")
            return result

        except json.JSONDecodeError as e:
            last_error = f"JSON parse error (attempt {attempt}): {e}. Raw snippet: {raw[:300]}"
            logger.error(last_error)

        except Exception as e:
            last_error = f"Groq API error (attempt {attempt}): {e}"
            logger.error(last_error)
            err_str = str(e).lower()
            # Don't retry on auth/billing errors — fail immediately with clear message
            if "authentication" in err_str or "401" in err_str or "api key" in err_str:
                raise HTTPException(
                    status_code=401,
                    detail="Invalid GROQ_API_KEY. Double-check your key at console.groq.com"
                )
            if "rate limit" in err_str or "429" in err_str:
                raise HTTPException(
                    status_code=429,
                    detail="Groq rate limit hit. Wait a moment and retry."
                )

    # All 3 attempts failed
    logger.error(f"All 3 attempts failed. Last error: {last_error}")
    raise HTTPException(
        status_code=500,
        detail=f"Evaluation failed after 3 attempts. Please retry. Details: {last_error}"
    )