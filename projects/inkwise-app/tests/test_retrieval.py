import pytest

from inkwise.cli import seed_demo
from inkwise.retrieval import Hit, HybridRetriever, Scope
from inkwise.rubrics import RubricRepository
from inkwise.settings import Settings


class Route:
    def __init__(self, hits=None, error=False):
        self.hits, self.error = hits, error

    async def query(self, *args):
        if self.error:
            raise TimeoutError("synthetic")
        return self.hits


def hit(identifier, text="Reviewed synthetic case", tenant="a"):
    return Hit(identifier, text, {"tenantId": tenant, "release": "synthetic-v1", "languagePolicy": "en",
        "genre": "short-text", "rubricId":"english-demo", "gradeMin": 5, "gradeMax": 12, "approved": True}, "test")


@pytest.fixture
def context(tmp_path):
    settings = Settings(rubric_dir=tmp_path)
    seed_demo(settings, "a")
    return settings, RubricRepository(tmp_path).get("a", "english-demo"), Scope("a", "synthetic-v1", "en", "short-text", 7, "essay-hash")


@pytest.mark.asyncio
async def test_cross_tenant_hits_are_removed_even_if_provider_returns_them(context):
    settings, rubric, scope = context
    retriever = HybridRetriever(settings, Route([hit("a"), hit("b", tenant="b")]), Route([hit("a")]))
    result = await retriever.retrieve(scope, rubric, "query")
    assert [e["id"] for e in result.examples] == ["a"]
    assert "OUT_OF_SCOPE_EVIDENCE_REJECTED" in result.warnings
    assert result.rubric is rubric


@pytest.mark.asyncio
async def test_both_routes_down_keep_exact_mandatory_rules(context):
    settings, rubric, scope = context
    result = await HybridRetriever(settings, Route(error=True), Route(error=True)).retrieve(scope, rubric, "query")
    assert result.examples == [] and result.rubric is rubric
    assert len(result.warnings) == 2


@pytest.mark.asyncio
async def test_conflicting_same_id_is_not_arbitrarily_selected(context):
    settings, rubric, scope = context
    result = await HybridRetriever(settings, Route([hit("x", "Version one")]), Route([hit("x", "Version two")])).retrieve(scope, rubric, "query")
    assert result.examples == []
    assert "EVIDENCE_VERSION_CONFLICT" in result.warnings


@pytest.mark.asyncio
async def test_reference_ranks_ignore_repeats_and_rejected_versions(context):
    settings, rubric, scope = context
    wrong = hit("other")
    wrong.metadata["rubricId"] = "other-standard"
    retriever = HybridRetriever(
        settings,
        Route([wrong, hit("a"), hit("a"), hit("b"), hit("c")]),
        Route([hit("b", "Another revision"), hit("c")]),
    )
    result = await retriever.retrieve(scope, rubric, "synthetic")
    assert [item["id"] for item in result.examples] == ["c", "a"]
    assert result.provenance == [
        {"id": "c", "rrf": 1 / 62 + 1 / 61, "ranks": [2, 1]},
        {"id": "a", "rrf": 1 / 61, "ranks": [1, None]},
    ]
    assert "OUT_OF_SCOPE_EVIDENCE_REJECTED" in result.warnings
    assert "EVIDENCE_VERSION_CONFLICT" in result.warnings


@pytest.mark.asyncio
async def test_teacher_case_requires_live_authorization_not_index_boolean(context):
    settings,rubric,scope=context
    record=hit("case")
    record.metadata["sourceKind"]="teacher-case"
    result=await HybridRetriever(settings,Route([record]),Route([])).retrieve(scope,rubric,"query")
    assert result.examples==[]
    assert "REVOKED_OR_UNVERIFIED_CASE_REJECTED" in result.warnings


@pytest.mark.asyncio
async def test_same_school_different_rubric_is_not_a_valid_anchor(context):
    settings,rubric,scope=context
    wrong=hit('wrong');wrong.metadata['rubricId']='different-teacher-standard'
    result=await HybridRetriever(settings,Route([wrong]),Route([])).retrieve(scope,rubric,'query')
    assert result.examples==[]


@pytest.mark.asyncio
async def test_one_case_cannot_fill_the_entire_few_shot_context(context):
    settings,rubric,scope=context
    rows=[hit(str(i)) for i in range(4)]+[hit('other')]
    for row in rows:row.metadata['source']='same-case'
    rows[-1].metadata['source']='other-case'
    result=await HybridRetriever(settings,Route(rows),Route([])).retrieve(scope,rubric,'query')
    assert len(result.examples)==3
    assert any(item['source']=='other-case' for item in result.examples)

@pytest.mark.asyncio
async def test_optional_route_failure_is_classified_without_raw_error(context, caplog):
    class Broken:
        async def query(self, *args):
            raise TypeError('SYNTHETIC_PRIVATE_ROUTE_EXCEPTION')
    settings, rubric, scope = context
    result = await HybridRetriever(settings, Broken(), Route([])).retrieve(scope, rubric, 'synthetic')
    assert result.rubric is rubric and result.examples == []
    assert 'category=internal' in caplog.text
    assert 'SYNTHETIC_PRIVATE_ROUTE_EXCEPTION' not in caplog.text

@pytest.mark.asyncio
async def test_scope_denial_is_never_silently_downgraded(context):
    from inkwise.errors import DomainError
    class Denied:
        async def query(self, *args):
            raise DomainError('RULESET_SCOPE_MISMATCH', 403)
    settings, rubric, scope = context
    with pytest.raises(DomainError, match='RULESET_SCOPE_MISMATCH'):
        await HybridRetriever(settings, Denied(), Route([])).retrieve(scope, rubric, 'synthetic')

@pytest.mark.asyncio
async def test_scope_denial_cancels_the_other_inflight_route(context):
    import asyncio
    from inkwise.errors import DomainError
    finished=[]
    class Slow:
        async def query(self,*args):
            try:await asyncio.sleep(10)
            finally:finished.append(True)
    class Denied:
        async def query(self,*args):
            await asyncio.sleep(0)
            raise DomainError('RULESET_SCOPE_MISMATCH',403)
    settings,rubric,scope=context
    with pytest.raises(DomainError):
        await HybridRetriever(settings,Denied(),Slow()).retrieve(scope,rubric,'synthetic')
    assert finished==[True]


@pytest.mark.asyncio
async def test_repeated_searches_share_io_but_recheck_consent(context, monkeypatch):
    import asyncio
    from collections import Counter
    from inkwise import chroma_store
    from inkwise.retrieval import VectorRetriever
    settings, rubric, scope = context
    settings.chroma_host = "synthetic.invalid"
    settings.embedding_revision = "fixture-v1"
    counts = Counter()
    approved = {"card"}
    card = hit("card")
    card.metadata.update(sourceKind="curriculum-reference", referenceHash="fixture-v1")

    class Graph:
        async def query(self, *args):
            counts["graph"] += 1
            await asyncio.sleep(.01)
            return []

    class Encoder:
        async def embed(self, texts):
            counts["embed"] += 1
            await asyncio.sleep(.01)
            return [[1., 0.01 if "please" in texts[0] else 0.] + [0.] * 1022]

    async def search(self, vector, where):
        counts["vector"] += 1
        return {"ids": [[card.id]], "documents": [[card.text]], "metadatas": [[card.metadata]]}

    async def validate(scope, hits):
        counts["validate"] += 1
        return approved

    monkeypatch.setattr(chroma_store.ChromaStore, "query", search)
    retriever = HybridRetriever(settings, Graph(), VectorRetriever(settings, Encoder()), validate)
    async def read(query="organization", rules=rubric):
        return await retriever.retrieve(scope, rules, query)
    batches = await asyncio.gather(read(), read(), read())
    assert all(b.examples for b in batches)
    assert counts == {"graph": 1, "embed": 1, "vector": 1, "validate": 3}
    assert (await read("organization please")).examples
    assert counts["embed"] == 2 and counts["vector"] == 1
    approved.clear()
    assert not (await read()).examples
    assert counts["validate"] == 5
    settings.embedding_revision = "fixture-v2"
    await read()
    assert counts["vector"] == 2 and counts["embed"] == 3
    changed = rubric.model_copy(deep=True)
    changed.rules.reverse()
    await read(rules=changed)
    assert counts["vector"] == 3
    retriever.clear()
    await read()
    assert counts["vector"] == 4


@pytest.mark.asyncio
async def test_vector_cache_expiry_capacity_and_isolation(context, monkeypatch):
    from collections import Counter
    from dataclasses import replace
    from inkwise.retrieval import VectorRetriever
    settings, _, scope = context
    settings.chroma_host = "fixture.invalid"
    settings.embedding_revision = "fixed"
    calls = Counter()

    class Encoder:
        async def embed(self, texts):
            calls["embed"] += 1
            return [[float(i == int(texts[0])) for i in range(1024)]]

    async def search(scope, vector):
        calls["vector"] += 1
        card = hit("card", tenant=scope.tenant)
        card.metadata.update(sourceKind="curriculum-reference", referenceHash="v1")
        return [card]

    now = 0.
    route = VectorRetriever(settings, Encoder())
    monkeypatch.setattr(route, "_search", search)
    route.clock = lambda: now
    async def get(n=0, current=scope):
        return await route.query(current, str(n), rules_hash="fixed")

    (await get())[0].text = "caller mutation"
    assert (await get())[0].text != "caller mutation"
    assert calls == {"embed": 1, "vector": 1}
    now = 30.
    await get()
    assert calls == {"embed": 1, "vector": 2}
    now = 120.
    await get()
    assert calls == {"embed": 2, "vector": 3}
    await get(current=replace(scope, tenant="b"))
    await get(current=replace(scope, essay_hash="different"))
    assert calls == {"embed": 4, "vector": 5}
    for n in range(1, 13):
        await get(n)
    assert len(route.references) == len(route.encodings) == route.MAX_ENTRIES
    assert calls["vector"] == 17
    route.clear()
    assert not route.references and not route.encodings
    settings.embedding_revision = ""
    await get()
    await get()
    assert calls["vector"] == 19 and not route.references and not route.encodings


@pytest.mark.asyncio
async def test_read_waiter_cancellation_and_failure_do_not_poison_next_read():
    import asyncio
    from inkwise.singleflight import SingleFlight
    reads = SingleFlight()
    ready = asyncio.Event()
    finish = asyncio.Event()

    async def slow():
        ready.set()
        await finish.wait()
        return 1

    leader = asyncio.create_task(reads.run("key", slow))
    await ready.wait()
    waiter = asyncio.create_task(reads.run("key", slow))
    await asyncio.sleep(0)
    waiter.cancel()
    with pytest.raises(asyncio.CancelledError):
        await waiter
    finish.set()
    assert await leader == 1 and not reads.pending

    async def failed():
        raise TimeoutError()

    with pytest.raises(TimeoutError):
        await reads.run("key", failed)
    assert await reads.run("key", slow) == 1 and not reads.pending


@pytest.mark.asyncio
async def test_cached_reference_rechecked_against_changed_pack(context, tmp_path, monkeypatch):
    import json
    from inkwise.reference import card_text, eligible_cards, load_reference_pack, validate_reference_hits
    from inkwise.retrieval import VectorRetriever
    settings, rubric, scope = context
    settings.chroma_host = "fixture.invalid"
    settings.embedding_revision = "fixed"
    pack, checksum = load_reference_pack(settings.reference_pack)
    path = tmp_path / "mutable-pack.json"
    path.write_bytes(settings.reference_pack.read_bytes())
    card = eligible_cards(pack, scope.language, scope.grade)[0]
    row = hit("ref", text=card_text(card, pack))
    row.metadata.update(sourceKind="curriculum-reference", referenceHash=checksum, source=card.id)
    reads = []

    class Encoder:
        async def embed(self, texts):
            return [[1.] + [0.] * 1023]

    async def search(scope, vector):
        reads.append(1)
        return [row]

    async def validate(scope, hits):
        return validate_reference_hits(path, scope, hits)

    vector = VectorRetriever(settings, Encoder())
    monkeypatch.setattr(vector, "_search", search)
    retriever = HybridRetriever(settings, Route([]), vector, validate)
    assert (await retriever.retrieve(scope, rubric, "structure")).examples
    data = pack.model_dump(by_alias=True)
    for source in data["sources"]:
        source["enabled"] = False
    path.write_text(json.dumps(data))
    result = await retriever.retrieve(scope, rubric, "structure please")
    assert not result.examples and "REVOKED_OR_UNVERIFIED_CASE_REJECTED" in result.warnings
    assert len(reads) == 1 and not vector.references
