from app.services import media as mediamod


def test_library_media_is_served_as_plain_data_with_no_page_rights(client):
    meta = mediamod.store().put(b"<!doctype html><p>hello</p>", "note.html", "text/html")
    r = client.get(f"/api/media/{meta['id']}")
    assert r.status_code == 200
    assert r.headers["x-content-type-options"] == "nosniff"
    policy = r.headers["content-security-policy"]
    assert "sandbox" in policy and "default-src 'none'" in policy


def test_library_pictures_still_load(client):
    png = b"\x89PNG\r\n\x1a\n" + b"\x00" * 32
    meta = mediamod.store().put(png, "dot.png", "image/png")
    r = client.get(f"/api/media/{meta['id']}")
    assert r.status_code == 200
    assert r.headers["content-type"] == "image/png"
    assert r.content == png
