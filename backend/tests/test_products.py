import asyncio
import json

import httpx
import pytest
from backend.products import normalize, parse_html, ProductError, fetch, wildberries, ozon_widgets


def test_compressed_response_decoded_only_once():
    import gzip
    html = b'<meta property="og:title" content="Gift">'
    async def run():
        transport = httpx.MockTransport(lambda r: httpx.Response(200, headers={'content-encoding': 'gzip'}, content=gzip.compress(html)))
        async with httpx.AsyncClient(transport=transport) as client:
            result, _ = await fetch(client, 'https://kaspi.kz/shop/p/test-12345/')
            assert result.content == html
            assert 'content-encoding' not in result.headers
    asyncio.run(run())


def test_shared_link_and_store_autodetection():
    assert normalize('Посмотри https://www.wildberries.kz/catalog/35475467/detail.aspx?foo=bar', 'ozon') == ('https://www.wildberries.ru/catalog/35475467/detail.aspx', 'wb')


def test_auto_article_asks_store_before_any_request(monkeypatch):
    from backend import products
    async def fake(value, market):
        raise AssertionError('Must ask the store before looking up an article')
    monkeypatch.setattr(products, 'import_product', fake)
    with pytest.raises(ProductError, match='Wildberries'):
        asyncio.run(products.resolve_product('35475467', 'auto'))


@pytest.mark.parametrize('value,market,expected', [
    ('35475467', 'wb', 'https://www.wildberries.ru/catalog/35475467/detail.aspx'),
    ('155953566', 'ozon', 'https://www.ozon.ru/product/155953566/'),
    ('https://kaspi.kz/shop/p/example-123456/', '', 'https://kaspi.kz/shop/p/example-123456/'),
])
def test_normalize(value, market, expected):
    assert normalize(value, market)[0] == expected


@pytest.mark.parametrize('value', ['https://127.0.0.1/a', 'https://kaspi.kz.evil.com/a', 'https://user:pass@kaspi.kz/a', 'https://kaspi.kz:8080/a', '12345'])
def test_reject_unsafe_input(value):
    with pytest.raises(ProductError):
        normalize(value)


def test_kaspi_metadata():
    html = '''<meta property="og:title" content="Книга &amp; подарок"><meta property="og:image" content="https://resources.cdn-kaspi.kz/photo.jpg"><meta property="product:price:amount" content="15 990"><meta name="description" content="Краткое описание">'''
    p = parse_html(html, 'https://kaspi.kz/shop/p/book-123456/', 'kaspi')
    assert p['t'] == 'Книга & подарок'
    assert p['price'] == 15990 and p['currency'] == 'KZT'
    assert p['description'] == 'Краткое описание'
    assert p['image'].endswith('photo.jpg')


def test_ozon_jsonld():
    data = {'@graph': [{'@type': 'Product', 'name': 'Кружка', 'image': [{'url': 'https://ir.ozone.ru/photo.jpg'}], 'description': '<p>Керамика</p>', 'offers': [{'price': '1299.50', 'priceCurrency': 'RUB'}]}]}
    p = parse_html('<script type="application/ld+json">' + json.dumps(data) + '</script>', 'https://www.ozon.ru/product/12345/', 'ozon')
    assert p['price'] == 1299.5 and p['t'] == 'Кружка'
    assert p['description'] == 'Керамика'
    assert p['image'] == 'https://ir.ozone.ru/photo.jpg'


def test_redirect_cannot_access_internal_network():
    requested = []
    def handler(request):
        requested.append(str(request.url))
        return httpx.Response(302, headers={'location': 'http://169.254.169.254/latest/meta-data/'})
    async def run():
        async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
            with pytest.raises(ProductError):
                await fetch(client, 'https://kaspi.kz/shop/p/test-12345/')
    asyncio.run(run())
    assert len(requested) == 1


def test_wb_article_photo_and_price():
    def handler(request):
        if 'card.json' in request.url.path:
            return httpx.Response(200, json={'nm_id': 35475467, 'imt_name': 'LEGO', 'description': 'Конструктор'})
        return httpx.Response(200, json={'products': [{'id': 35475467, 'sizes': [{'price': {'product': 129900}}]}]})
    async def run():
        async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
            p = await wildberries(client, 'https://www.wildberries.ru/catalog/35475467/detail.aspx')
            assert p['price'] == 1299
            assert p['image'] == 'https://basket-03.wbbasket.ru/vol354/part35475/35475467/images/big/1.webp'
    asyncio.run(run())


def test_ozon_widget_fallback():
    payload = {'widgetStates': {'webProductHeading-1': json.dumps({'title': 'Термос'}), 'webGallery-1': json.dumps({'images': [{'src': 'https://ir.ozone.ru/test.jpg'}]}), 'webPrice-1': json.dumps({'price': '2 599 ₽'})}}
    async def run():
        async with httpx.AsyncClient(transport=httpx.MockTransport(lambda r: httpx.Response(200, json=payload))) as client:
            p = await ozon_widgets(client, 'https://www.ozon.ru/product/12345/')
            assert p['t'] == 'Термос' and p['price'] == 2599 and p['image']
    asyncio.run(run())
