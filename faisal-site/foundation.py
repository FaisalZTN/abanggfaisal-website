import json


def structured_data(kind, canonical, title, description, image, item):
    schema = {
        '@context': 'https://schema.org', '@type': kind,
        'url': canonical, 'name': title, 'description': description, 'inLanguage': 'id',
        'image': image,
    }
    if kind == 'Article':
        schema.update(headline=title, datePublished=item['iso_date'],
                      author={'@type': 'Person', 'name': 'Faisal', 'url': 'https://abanggfaisal.my.id/about/'},
                      mainEntityOfPage=canonical)
    if kind == 'Course':
        schema['provider'] = {'@type': 'Person', 'name': 'Faisal', 'url': 'https://abanggfaisal.my.id/about/'}
    if kind == 'Product':
        schema.pop('inLanguage')
        schema['sku'] = item['id']
        # A voucher can discount a paid service, so its free code is not a product offer.
        if item.get('availability') == 'available' and item.get('checkout') and not item.get('coupon_code'):
            schema['offers'] = {
                '@type': 'Offer', 'url': item['checkout'], 'price': item['price'],
                'priceCurrency': 'IDR', 'availability': 'https://schema.org/InStock',
            }
    payload = json.dumps(schema, ensure_ascii=False, separators=(',', ':')).replace('<', '\\u003c')
    return f'<script type="application/ld+json">{payload}</script>'
