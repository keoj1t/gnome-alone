import os
os.environ['DEV_AUTH'] = 'true'
from datetime import datetime, timezone
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool
from backend import main
from backend.characters import DEFAULT_CHARACTER


def test_character_persistence_delivery_and_anonymity(monkeypatch):
    engine = create_engine('sqlite://', connect_args={'check_same_thread': False}, poolclass=StaticPool)
    monkeypatch.setattr(main, 'engine', engine)
    monkeypatch.setenv('DEV_AUTH', 'true')
    main.Base.metadata.create_all(engine)
    c = TestClient(main.app)
    def login(i):
        token = c.post('/api/auth', json={'dev_id': str(i)}).json()['token']
        return {'Authorization': 'Bearer ' + token}
    users = [login(i) for i in range(4)]
    ids = [c.get('/api/me', headers=h).json()['id'] for h in users]
    skin = {**DEFAULT_CHARACTER, 'kind': 'santa', 'accessory': 'antlers', 'coat': '#4168a1'}
    assert c.put('/api/me/character', headers=users[0], json=skin).json() == skin
    assert c.get('/api/me', headers=login(0)).json()['character'] == skin
    assert c.put('/api/me/character', headers=users[0], json={**skin, 'accessory': 'javascript'}).status_code == 422
    gid = c.post('/api/groups', headers=users[0], json={'name': 'Skins', 'budget': 10000, 'draw_at': '2030-12-15T12:00:00Z', 'gift_at': '2030-12-25T12:00:00Z'}).json()['id']
    path = f'/api/groups/{gid}'
    g = c.get(path, headers=users[0]).json()
    for h in users[1:3]: c.post('/api/groups/join', headers=h, json={'code': g['code']})
    assert c.get(path, headers=users[1]).json()['members'][0]['character'] == skin
    c.post(path + '/draw', headers=users[0])
    with Session(engine) as s:
        receiver = s.scalar(select(main.Pair.receiver).where(main.Pair.group == gid, main.Pair.giver == ids[0]))
    recipient = users[ids.index(receiver)]
    payload = {'title': 'Secret gift', 'image': 'https://example.com/gift.jpg'}
    assert c.put(path + '/delivery', headers=users[0], json=payload).status_code == 200
    assert c.get(path + '/delivery/incoming', headers=users[3]).status_code == 403
    gift = c.get(path + '/delivery/incoming', headers=recipient).json()
    assert gift is None
    assert c.get(path, headers=recipient).json()['gift_available'] is False
    assert c.post(path + '/chat/gift', headers=users[0], json={'text': 'Hello!'}).status_code == 200
    assert set(c.get(path + '/chat/santa', headers=recipient).json()[0]) == {'id', 'w', 't'}
    assert c.post(path + '/delivery/open', headers=recipient).status_code == 409
    assert c.get(path, headers=recipient).json()['gift_opened'] is False
    with Session(engine) as s:
        group = s.get(main.Group, gid)
        group.gift_at = '2000-12-25T12:00:00+00:00'
        s.commit()
    for h in users[1:3]:
        assert c.put(path + '/delivery', headers=h, json={'title': 'Another gift'}).status_code == 200
    for h in users[:3]:
        assert c.put(path + '/status/bought', headers=h, json={'value': True}).status_code == 200
    assert c.post(path + '/reveal', headers=users[0]).status_code == 200
    revealed = c.get(path + '/delivery/incoming', headers=recipient).json()
    assert revealed['character'] == skin and not revealed['anonymous']
    assert c.post(path + '/delivery/open', headers=recipient).status_code == 200
    assert c.get(path, headers=recipient).json()['received'] is True
    assert c.put(path + '/delivery', headers=users[0], json=payload).status_code == 409
    assert c.delete('/api/me', headers=users[0]).status_code == 200
    with Session(engine) as s:
        assert s.get(main.Profile, ids[0]) is None
