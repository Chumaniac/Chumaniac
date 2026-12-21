"""Seeded random checks of rules the code relies on but states nowhere else.

Each test draws a few hundred cases from a fixed seed, so a failure is reproducible.
"""
import json
import math
import random

import pytest

from marine import data_quality, operational_workload
from marine.forecast import FEATURES, WeightedRegression
from marine.storage import CAPACITIES, canonical, digest


class AcceptAll:
    """Stands in for the schema validator: these checks are about what follows it."""

    @staticmethod
    def is_valid(event):
        return True


def random_json(rng, depth=0):
    kind = rng.randrange(7 if depth < 3 else 5)
    if kind == 0:
        return rng.choice([None, True, False])
    if kind == 1:
        return rng.randrange(-10**6, 10**6)
    if kind == 2:
        return round(rng.uniform(-1000, 1000), 3)
    if kind in (3, 4):
        return ''.join(rng.choice('abc 海区\n"\\é') for _ in range(rng.randrange(6)))
    if kind == 5:
        return [random_json(rng, depth + 1) for _ in range(rng.randrange(4))]
    return {f'k{index}': random_json(rng, depth + 1) for index in range(rng.randrange(4))}


def shuffled(rng, value):
    if isinstance(value, dict):
        keys = list(value)
        rng.shuffle(keys)
        return {key: shuffled(rng, value[key]) for key in keys}
    if isinstance(value, list):
        return [shuffled(rng, item) for item in value]
    return value


def test_digest_ignores_key_order_and_follows_content():
    rng = random.Random(20261208)
    for _ in range(300):
        value = {'a': random_json(rng), 'b': random_json(rng), 'c': random_json(rng)}
        assert canonical(shuffled(rng, value)) == canonical(value)
        assert digest(shuffled(rng, value)) == digest(value)
        changed = dict(value, d=1)
        assert digest(changed) != digest(value)


HOSTILE_PAYLOADS = [
    '', 'null', '[]', '"text"', '12', 'NaN', '{', '{"a":NaN}', '{"a":Infinity}', '{"a":1e999}',
    '{"data":[]}', '{"data":{"sensorQuality":"invalid"},"eventType":"environment.reading"}',
    '[' * 5000, '{"a":' * 5000, '{"a":"\ud800"}', '{"tenantId":["demo"]}', b'\xff\xfe', None, 7,
    '{"a":' + '9' * 400 + '}',
]


def test_inspect_event_answers_for_any_stored_payload():
    rng = random.Random(20261209)
    payloads = list(HOSTILE_PAYLOADS)
    for _ in range(300):
        text = json.dumps(random_json(rng), ensure_ascii=rng.random() < .5)
        payloads.append(text if rng.random() < .7 else text[:rng.randrange(len(text) + 1)])
    for payload in payloads:
        event, codes = data_quality.inspect_event(AcceptAll, 'demo', 'event-1', payload, 'not-a-hash')
        assert isinstance(event, dict)
        assert set(codes) <= set(data_quality.ISSUES) and len(codes) == len(set(codes))
        # A payload that is not a JSON object can never pass as a record.
        try:
            parsed = json.loads(payload)
        except (ValueError, TypeError, RecursionError):
            parsed = None
        if not isinstance(parsed, dict):
            assert event == {} and 'schemaInvalid' in codes
        assert 'hashMismatch' in codes and 'identityMismatch' in codes


def test_inspect_event_accepts_exactly_the_recorded_hash():
    rng = random.Random(20261210)
    for _ in range(200):
        body = {'tenantId': 'demo', 'eventId': 'event-1', 'eventType': 'fish.observation',
                'data': {'speciesId': 'saithe', 'extra': random_json(rng)}}
        recorded = digest(body)
        stored = json.dumps(shuffled(rng, dict(body, receivedAt=rng.random())))
        assert data_quality.inspect_event(AcceptAll, 'demo', 'event-1', stored, recorded) == (json.loads(stored), [])
        tampered = json.dumps(dict(body, data=dict(body['data'], speciesId='cod')))
        assert data_quality.inspect_event(AcceptAll, 'demo', 'event-1', tampered, recorded)[1] == ['hashMismatch']
        assert data_quality.inspect_event(AcceptAll, 'other', 'event-1', stored, recorded)[1] == ['identityMismatch']


def environment_codes(data):
    stored = json.dumps({'tenantId': 'demo', 'eventId': 'e', 'eventType': 'environment.reading', 'data': data})
    return data_quality.inspect_event(AcceptAll, 'demo', 'e', stored, digest(json.loads(stored)))[1]


def test_environment_readings_report_gaps_and_sensor_state_independently():
    rng = random.Random(20261211)
    for _ in range(200):
        data = {key: rng.choice([None, 0, 12.5]) for key in ('temperatureC', 'salinityPsu', 'turbidityNtu')
                if rng.random() < .8}
        quality = rng.choice([None, 'good', 'suspect', 'invalid', 'INVALID', 3])
        if quality is not None:
            data['sensorQuality'] = quality
        expected = []
        if any(data.get(key) is None for key in ('temperatureC', 'salinityPsu', 'turbidityNtu')):
            expected.append('environmentIncomplete')
        if quality in ('suspect', 'invalid'):
            expected.append('sensorSuspect' if quality == 'suspect' else 'sensorInvalid')
        assert environment_codes(data) == expected


def label_rows(rng, count):
    rows = []
    for index in range(count):
        origin = index * 3600.0 + rng.uniform(0, 600)
        rows.append({
            'originAt': origin,
            'labelAvailableAt': origin + rng.uniform(600, 5400),
            'cpue': max(0.0, rng.gauss(8, 3)),
            'quality': rng.choice([1, 1, .6, .2]),
            'features': {'observationCount': rng.randrange(0, 200), 'temperatureC': rng.uniform(5, 30),
                         'salinityPsu': rng.uniform(28, 36), 'turbidityNtu': rng.uniform(0, 40),
                         'hourSin': rng.uniform(-1, 1), 'hourCos': rng.uniform(-1, 1)},
        })
    return rows


def test_forecast_interval_is_ordered_and_survives_a_round_trip():
    rng = random.Random(20261212)
    for _ in range(25):
        rows = label_rows(rng, rng.randrange(80, 160))
        model = WeightedRegression().fit(rows, rows[-1]['labelAvailableAt'] + 1)
        restored = WeightedRegression.load(json.loads(json.dumps(model.dump())))
        assert model.radius >= 0
        for _ in range(20):
            features = {key: rng.uniform(-50, 250) for key in FEATURES}
            try:
                prediction = model.predict(features)
            except ValueError:
                with pytest.raises(ValueError):
                    restored.predict(features)
                continue
            assert 0 <= prediction['lower'] <= prediction['point'] <= prediction['upper']
            assert all(math.isfinite(prediction[key]) for key in ('lower', 'point', 'upper'))
            assert restored.predict(features) == prediction


def test_forecast_never_learns_from_labels_that_have_not_matured():
    rng = random.Random(20261213)
    for _ in range(25):
        rows = label_rows(rng, 140)
        now = rows[rng.randrange(90, 130)]['originAt']
        before = WeightedRegression().fit(rows, now).dump()
        for row in rows:
            if row['labelAvailableAt'] > now:
                row['cpue'] = rng.uniform(0, 10**6)
                row['features'] = {key: rng.uniform(-10**6, 10**6) for key in FEATURES}
        assert WeightedRegression().fit(rows, now).dump() == before


@pytest.mark.parametrize('bad', [math.nan, math.inf, -math.inf])
def test_forecast_refuses_non_finite_features(bad):
    rng = random.Random(20261214)
    rows = label_rows(rng, 100)
    model = WeightedRegression().fit(rows, rows[-1]['labelAvailableAt'] + 1)
    for key in FEATURES:
        with pytest.raises(ValueError):
            model.predict(dict(rows[0]['features'], **{key: bad}))


def test_capacity_status_only_rises_with_use():
    rng = random.Random(20261215)
    order = {'ok': 0, 'near': 1, 'full': 2}
    for key, limit in CAPACITIES.items():
        edges = {0, limit, limit - 1, limit + 1, limit * 4 // 5, limit * 4 // 5 - 1, limit * 4 // 5 + 1,
                 operational_workload.MAX_SAFE_COUNT}
        used = sorted(edges | {rng.randrange(0, limit * 2) for _ in range(200)})
        statuses = [operational_workload.metric(key, value) for value in used]
        ranks = [order[item['status']] for item in statuses]
        assert ranks == sorted(ranks)
        for value, item in zip(used, statuses):
            assert item['used'] == value and item['reason'] is None
            assert (item['status'] == 'full') == (value >= limit)
            assert (item['status'] == 'ok') == (value * 5 < limit * 4)


@pytest.mark.parametrize('used', [None, True, False, -1, 1.0, '3', operational_workload.MAX_SAFE_COUNT + 1])
def test_capacity_treats_unusable_counts_as_unknown(used):
    for key in CAPACITIES:
        item = operational_workload.metric(key, used)
        assert (item['used'], item['status'], item['reason']) == (None, 'unknown', 'record_unavailable')


def test_identifier_accepts_only_printable_text_within_the_byte_budget():
    rng = random.Random(20261216)
    alphabet = ['a', 'Z', '0', '-', ' ', '海', 'é', '\x00', '\x1f', '\x7f', '\x85', '\x9f', '\xa0', '\n', '😀']
    for _ in range(500):
        value = ''.join(rng.choice(alphabet) for _ in range(rng.randrange(0, 300)))
        expected = (0 < len(value.encode()) <= 512
                    and not any(ord(char) < 32 or 127 <= ord(char) <= 159 for char in value))
        assert operational_workload.identifier(value) is expected
    for value in (None, 5, b'abc', ['a'], '', 'a' * 512, 'a' * 513, '海' * 170, '海' * 171):
        assert operational_workload.identifier(value) is (isinstance(value, str) and 0 < len(value.encode()) <= 512)
