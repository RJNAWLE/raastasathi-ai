"""End-to-end API tests covering health, AI interpret, route search, nearby stops, TTS, and data import."""


def test_health_endpoint(client):
    res = client.get("/api/health")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "ok"
    assert body["stops_loaded"] >= 20
    assert body["routes_loaded"] >= 10
    assert body["active_data_source"] == "SAMPLE_DEMO"


def test_ai_interpret_marathi_demo_query(client):
    res = client.post(
        "/api/ai/interpret",
        json={"text": "मला पुणे स्टेशनवरून स्वारगेटला जायचं आहे.", "language": "mr-IN"},
    )
    assert res.status_code == 200
    data = res.json()
    assert data["intent"] == "find_route"
    assert data["origin_stop"]["stop_id"] == "STOP_PUNE_STATION"
    assert data["destination_stop"]["stop_id"] == "STOP_SWARGATE"
    assert data["needs_followup"] is False


def test_ai_interpret_romanized_marathi_and_hindi_and_english(client):
    cases = [
        ("mala shivajinagar varun hinjewadi la jaycha aahe", "mr-IN", "STOP_SHIVAJINAGAR", "STOP_HINJEWADI"),
        ("मुझे पुणे स्टेशन से कात्रज जाना है", "hi-IN", "STOP_PUNE_STATION", "STOP_KATRAJ"),
        ("From Deccan to Hadapsar", "en-IN", "STOP_DECCAN", "STOP_HADAPSAR"),
    ]
    for query, lang, expected_orig, expected_dest in cases:
        res = client.post("/api/ai/interpret", json={"text": query, "language": lang})
        assert res.status_code == 200
        body = res.json()
        assert body["intent"] == "find_route"
        assert body["origin_stop"]["stop_id"] == expected_orig
        assert body["destination_stop"]["stop_id"] == expected_dest


def test_ai_interpret_missing_origin_asks_followup(client):
    res = client.post(
        "/api/ai/interpret",
        json={"text": "मला स्वारगेटला जायचं आहे.", "language": "mr-IN"},
    )
    assert res.status_code == 200
    body = res.json()
    assert body["intent"] == "clarify_origin"
    assert body["needs_followup"] is True
    assert body["followup_field"] == "origin"
    assert body["destination_stop"]["stop_id"] == "STOP_SWARGATE"


def test_routes_search_up_to_three_alternatives_and_integrity(client):
    res = client.post(
        "/api/routes/search",
        json={
            "origin_stop_id": "STOP_PUNE_STATION",
            "destination_stop_id": "STOP_SWARGATE",
            "preference": "simplest",
            "language": "mr-IN",
            "max_alternatives": 3,
        },
    )
    assert res.status_code == 200
    body = res.json()
    assert body["found"] is True
    assert 1 <= len(body["alternatives"]) <= 3
    assert body["is_verified_data"] is False
    assert body["data_source"] == "SAMPLE_DEMO"
    for alt in body["alternatives"]:
        assert alt["fare_status"] == "unavailable"
        assert alt["verified_fare_inr"] is None
        assert alt["realtime_status"] == "unavailable"
        assert len(alt["guidance_steps"]) >= 3


def test_nearby_stops(client):
    res = client.get("/api/stops/nearby?lat=18.5289&lon=73.8744&limit=3")
    assert res.status_code == 200
    body = res.json()
    assert len(body["stops"]) == 3
    assert body["stops"][0]["stop_id"] == "STOP_PUNE_STATION"


def test_tts_speak_endpoint(client):
    res = client.post(
        "/api/tts/speak",
        json={
            "text": "तुमच्या जवळच्या बस स्टॉपवर जा आणि उपलब्ध मार्गानुसार स्वारगेटकडे प्रवास करा.",
            "language": "mr-IN",
            "include_audio_base64": False,
        },
    )
    assert res.status_code == 200
    body = res.json()
    assert body["language"] == "mr-IN"
    assert body["provider"] == "browser_speech_synthesis"


def test_voice_transcribe_without_key_returns_clear_status(client):
    res = client.post(
        "/api/voice/transcribe",
        data={"language": "mr-IN"},
        files={"audio": ("sample.webm", b"fake-audio-bytes", "audio/webm")},
    )
    assert res.status_code == 200
    body = res.json()
    assert body["provider"] == "unavailable"
