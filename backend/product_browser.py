"""Render public product pages when static metadata is unavailable; no CAPTCHA bypass."""
import asyncio
import os
import time
from urllib.parse import urlsplit, unquote

from backend.products import ProductError, normalize, parse_html, clean, amount, image_url

_slots = asyncio.Semaphore(2)


async def browser_product(url, market):
    if os.getenv('PRODUCT_BROWSER', 'true') != 'true':
        raise ProductError('Магазин не отдал карточку. Попробуйте позже или добавьте товар вручную.')
    from playwright.async_api import async_playwright, Error as BrowserError
    normalize(url)
    try:
        async with asyncio.timeout(32), _slots, async_playwright() as p:
            options = {'headless': True}
            if os.name == 'nt':
                options['channel'] = 'msedge'
            if os.getenv('PRODUCT_BROWSER_CHANNEL'):
                options['channel'] = os.environ['PRODUCT_BROWSER_CHANNEL']
            if os.getenv('PRODUCT_PROXY_URL'):
                proxy = urlsplit(os.environ['PRODUCT_PROXY_URL'])
                options['proxy'] = {'server': f'{proxy.scheme}://{proxy.hostname}:{proxy.port or 8080}'}
                if proxy.username:
                    options['proxy'].update(username=unquote(proxy.username), password=unquote(proxy.password or ''))
            browser = await p.chromium.launch(**options)
            try:
                context = await browser.new_context(locale='ru-RU', viewport={'width': 1280, 'height': 900}, service_workers='block')
                async def guard(route):
                    request = route.request
                    host = urlsplit(request.url).hostname or ''
                    try:
                        if request.is_navigation_request():
                            normalize(request.url)
                        elif request.resource_type in ('image', 'font', 'media'):
                            return await route.abort()
                        elif not any(host == d or host.endswith('.' + d) for d in ('kaspi.kz', 'cdn-kaspi.kz', 'wildberries.ru', 'wildberries.kz', 'wb.ru', 'wbbasket.ru', 'wbstatic.net', 'ozon.ru', 'ozon.kz', 'ozon.com', 'ozon.by', 'ozone.ru')):
                            return await route.abort()
                    except ValueError:
                        return await route.abort()
                    await route.continue_()
                await context.route('**/*', guard)
                page = await context.new_page()
                await page.goto(url, wait_until='domcontentloaded', timeout=18000)
                try:
                    await page.locator('h1').first.wait_for(timeout=4500)
                except BrowserError:
                    pass
                await page.wait_for_timeout(900)
                final_url, actual_market = normalize(page.url)
                result = parse_html(await page.content(), final_url, actual_market)
                # Only extract DOM fallbacks from an actual product URL, never a challenge page.
                product_path = urlsplit(final_url).path
                if '/product/' in product_path or '/shop/p/' in product_path or '/catalog/' in product_path:
                    dom = await page.evaluate('''() => {
                      const text = selector => document.querySelector(selector)?.textContent?.trim() || '';
                      const images = [...document.querySelectorAll('img')];
                      return {title:text('h1'),
                        image:images.find(i => /(?:cdn-kaspi|ir\\.ozone|wbbasket|wbstatic)/.test(i.currentSrc || i.src) && !/logo|icon|avatar/.test(i.src))?.src || '',
                        price:text('[data-widget="webPrice"]') || text('.item__price-once') || text('.price-block__final-price'),
                        description:text('[data-widget="webDescription"]') || text('.item__description-text')};
                    }''')
                    result['t'] = result['t'] or clean(dom['title'], 200)
                    result['image'] = result['image'] or image_url(dom['image'], final_url)
                    result['description'] = result['description'] or clean(dom['description'])
                    if not result['price']:
                        import re
                        price = re.search(r'([\d][\d\s\u00a0\u2009]*(?:[.,]\d{1,2})?)\s*[₽₸]', dom['price'])
                        result['price'] = amount(price[1]) if price else None
                if not result['t'] or not result['image'] or result['t'].strip().lower() in ('ozon', 'wildberries', 'kaspi', 'kaspi.kz') or any(w in result['t'].lower() for w in ('captcha', 'доступ ограничен', 'проверка браузера', 'access denied')):
                    raise ProductError('Магазин ограничил доступ к карточке. Вставьте полную ссылку или добавьте товар вручную — название, фото и цену.')
                result['fetched_at'] = int(time.time())
                return result
            finally:
                await browser.close()
    except (BrowserError, TimeoutError, NotImplementedError):
        raise ProductError('Не удалось загрузить товар из магазина. Попробуйте полную ссылку или добавьте товар вручную с фото.')
