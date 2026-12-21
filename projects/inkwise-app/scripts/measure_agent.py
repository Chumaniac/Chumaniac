"""Offline A/B fixture. Set PYTHONPATH to the revision's src dir. No external services."""

import asyncio
import json
import tempfile
import time
from collections import Counter
from pathlib import Path
from unittest.mock import patch

import httpx

from inkwise.cli import seed_demo
from inkwise.contracts import Rubric
from inkwise.database import Base, Job, create_session_factory
from inkwise.grading import build_grading_graph
from inkwise.model_receipts import ReceiptGateway
from inkwise.providers import CallBudget, Reflection
from inkwise.retrieval import HybridRetriever, Scope, VectorRetriever
from inkwise.rubrics import RubricRepository, digest
from inkwise.settings import Settings
from inkwise.worker import claim_job


class Reads:
    def __init__(self, scope):
        self.calls = Counter()
        self.scope = scope

    async def query(self, *args):
        self.calls["graph"] += 1
        await asyncio.sleep(.008)
        return []

    async def embed(self, texts):
        self.calls["embedding"] += 1
        await asyncio.sleep(.008)
        return [[1., .01 if "please" in texts[0] else 0.] + [0.] * 1022]

    async def lookup(self, vector, where):
        self.calls["vector"] += 1
        await asyncio.sleep(.008)
        metadata = {"tenantId": "fixture", "release": self.scope.release, "languagePolicy": "en",
                    "genre": "short-text", "rubricId": "english-demo", "gradeMin": 5, "gradeMax": 12,
                    "approved": True, "sourceKind": "curriculum-reference", "referenceHash": "synthetic"}
        return {"ids": [["example"]], "documents": [["Synthetic reference"]], "metadatas": [[metadata]]}

    async def validate(self, scope, hits):
        self.calls["authorization"] += 1
        return {"example"}


async def measure(folder):
    cfg = Settings(data_dir=folder, database_url=f"sqlite:///{folder}/synthetic.sqlite",
                   rubric_dir=folder / "rules", model_name="fixture", model_base_url="http://provider.invalid/v1",
                   chroma_host="fixture.invalid", embedding_revision="synthetic", model_concurrency=2,
                   model_global_concurrency=2)
    seed_demo(cfg, "fixture")
    rubric = RubricRepository(cfg.rubric_dir).get("fixture", "english-demo")
    text = "A synthetic story about a small town. " * 24
    scope = Scope("fixture", rubric.release, "en", rubric.genre, 7, digest(text))
    reads = Reads(scope)
    retriever = HybridRetriever(cfg, reads, VectorRetriever(cfg, reads), reads.validate)

    def elapsed(start):
        return round(1000 * (time.perf_counter() - start), 2)

    async def retrieve(query):
        bundle = await retriever.retrieve(scope, rubric, query)
        assert [e["id"] for e in bundle.examples] == ["example"]

    metrics = {}
    with patch("inkwise.chroma_store.ChromaStore.query", reads.lookup):
        started = time.perf_counter()
        for query in ["organization", "organization please"] * 5:
            await retrieve(query)
        metrics["search_ms"] = elapsed(started)
        metrics["search_reads"] = dict(reads.calls)
        reads.calls.clear()
        started = time.perf_counter()
        await asyncio.gather(*(retrieve("organization") for _ in range(5)))
        metrics["burst_ms"] = elapsed(started)
        metrics["burst_reads"] = dict(reads.calls)

    engine, sessions = create_session_factory(cfg.database_url)
    Base.metadata.create_all(engine)
    with sessions.begin() as db:
        db.add(Job(id="fixture", tenant_id="fixture", classroom_id="c", owner_id="teacher",
                   idempotency_key="one", request_hash="fixture", status="queued", text=text,
                   text_hash=digest(text), payload={"grade": 7}, rubric=rubric.model_dump(by_alias=True)))
    job = claim_job(sessions, cfg)
    calls = Counter()

    async def provider(request):
        calls["requests"] += 1
        messages = json.loads(request.content)["messages"]
        calls["message_bytes"] += sum(len(m["content"].encode()) for m in messages)
        data = json.loads(messages[1]["content"])
        await asyncio.sleep(.020)
        if "initialScores" in data:
            scores = data["initialScores"]
            challenges = []
            if scores and scores[0]["band"] == 3:
                challenges.append({"dimension": scores[0]["dimension"], "reason": "Verify",
                                   "evidence": scores[0]["evidence"][0]})
            result = {"challenges": challenges, "summary": "Synthetic review."}
        else:
            result = {"dimension": data["dimension"], "band": 2 if data.get("challengeToCheck") else 3,
                      "reason": "Synthetic reason", "suggestion": "Add detail.",
                      "evidence": [{"start": 0, "end": 11, "quote": text[:11], "ruleId": data["rules"][0]["id"]}]}
        return httpx.Response(200, json={"choices": [{"finish_reason": "stop",
                              "message": {"content": json.dumps(result)}}]})

    async def notify(kind):
        pass

    async def pin(*args):
        calls["pin_checks"] += 1
        await asyncio.sleep(.008)

    budget = CallBudget(12)
    async with httpx.AsyncClient(transport=httpx.MockTransport(provider)) as client:
        gateway = ReceiptGateway(cfg, sessions, job, client)
        gateway.route_plan = {"route": {"revision": "fixture"}}
        graph = build_grading_graph(gateway, HybridRetriever(cfg, reads, reads), scope,
                                    Rubric.model_validate(job.rubric), budget, notify)
        with patch("inkwise.routing.verify_pin", pin):
            started = time.perf_counter()
            output = await graph.ainvoke({"text": text, "prompt": "Tell a story."}, {"recursion_limit": 15})
            metrics["debate_ms"] = elapsed(started)
            report = output["report"]
            assert len(report["reflections"]) == 2 and budget.used == 8
            metrics.update(calls)
            metrics["total"] = report["total"]
        gateway.route_plan = None
        calls.clear()

        async def duplicate():
            return await gateway.complete(Reflection, "repeat", {"initialScores": []}, budget)

        started = time.perf_counter()
        responses = await asyncio.gather(*(duplicate() for _ in range(5)), return_exceptions=True)
        metrics["duplicate_ms"] = elapsed(started)
        metrics["duplicate_successes"] = sum(isinstance(r, Reflection) for r in responses)
        metrics["duplicate_requests"] = calls["requests"]
        started = time.perf_counter()
        for _ in range(10):
            await duplicate()
        metrics["replay_ms"] = elapsed(started)
        metrics["replay_requests"] = calls["requests"] - metrics["duplicate_requests"]
        await gateway.close()
    engine.dispose()
    return metrics


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as root:
        print(json.dumps(asyncio.run(measure(Path(root))), sort_keys=True))
